---
id: skill-devops-versioning-ota
version: 1.0.0
status: production-verified
last_verified: 2026-11-22
origin_project: B2B-personal-ia + ReformAI
compatible_subagent: shapelab-mobile-ui / shapelab-backend-qa
stack: [flutter, dart, python, github-actions, firebase-hosting, pwa]
---

# Skill: Versionamento Monotônico, Anti-Cache PWA/OTA e Rastreabilidade SemVer

## 1. Objetivo
Padronizar o ciclo completo de versionamento nos produtos ShapeLab: cálculo automático e monotônico de `buildNumber` (`YYYYMMDDNN` seguro para 32 bits), sincronização Single-Source-of-Truth no Flutter/PWA, blindagem contra cache stale de manifests, detecção de atualização OTA em tempo real no cliente, limpeza de quota do Firebase Hosting e metadados `SemVer+build.<run>.<sha>` para backends e auditoria.

## 2. Contrato de Entrada e Dependências
- **Flutter / PWA (`mobile/`):**
  - `pubspec.yaml` (`version: X.Y.Z+YYYYMMDDNN`)
  - `lib/core/config/app_config.dart` (`appVersion`, `buildNumber`, `buildDate`, `releaseNotes`)
  - `lib/core/config/app_changelog.dart` (`AppChangelog.history` com `targetRoles`)
  - `web/version.json` (`version`, `build`, `updated_at`, `notes`, `changelog`)
  - `web/index.html` (`const APP_CURRENT_BUILD = ...;` + `initAssetCacheGuard`)
- **Backend / CI/CD:**
  - `package.json` ou `pyproject.toml` como fonte da versão base (`MAJOR.MINOR.PATCH`).
  - Variáveis de ambiente CI: `GITHUB_SHA` (ou `COMMIT_SHA`), `GITHUB_RUN_NUMBER` (ou `BUILD_NUMBER`), `GITHUB_OUTPUT`, `FIREBASE_SERVICE_ACCOUNT`.

## 3. Armadilhas Conhecidas (Gotchas de Produção)
- **Overflow de 32 bits no `versionCode` (Android/iOS):** Usar timestamp epoch em milissegundos estoura o limite de inteiro assinado 32 bits (`2147483647`). O padrão obrigatório é `YYYYMMDDNN` (10 dígitos, ex: `2026111604`), calculado via `git rev-list --count --since=hoje` com sequência diária limitada a `98` (`clamp(1, 98)`) e garantia monotônica de nunca ser menor que o `buildNumber` atual.
- **Tela branca / fontes quebradas no Flutter Web pós-deploy:** Browsers e Service Workers frequentemente servem `AssetManifest`, `FontManifest` ou `version.json` de cache antigo após um novo deploy. Intercepte `window.fetch` no `web/index.html` anexando `?_b=APP_CURRENT_BUILD` com `cache: 'no-store'`.
- **Loop infinito no banner de atualização:** O detector OTA (`PwaUpdateWrapper`) só deve exibir o banner quando `serverBuild > AppConfig.buildNumber`. Se `serverBuild <= localBuild`, deve chamar `reset()` imediatamente para limpar alertas espúrios.
- **Quota 429 no Firebase Hosting:** Deploys frequentes acumulam versões finalizadas/abandonadas e estouram a cota do Firebase Hosting. Execute uma rotina de GC via REST API (`firebasehosting.googleapis.com/v1beta1`) preservando a versão `live` + 2 versões `FINALIZED` recentes para rollback e deletando o restante antes do deploy.

## 4. Implementação Agnóstica (Boilerplate Blindado)

### (a) Núcleo Dart — Cálculo de Build `YYYYMMDDNN` e Sincronização (`tool/update_version.dart`)
```dart
// Cálculo monotônico YYYYMMDDNN seguro para 32-bit int
final now = DateTime.now().toUtc();
final year = now.year.toString().padLeft(4, '0');
final month = now.month.toString().padLeft(2, '0');
final day = now.day.toString().padLeft(2, '0');
final todayPrefix = '$year$month$day';

int todayCommitCount = 0;
final todayRes = Process.runSync(
  'git',
  ['rev-list', '--count', '--since=$year-$month-${day}T00:00:00Z', 'HEAD'],
  workingDirectory: mobileDir.path,
);
if (todayRes.exitCode == 0) {
  todayCommitCount = int.tryParse(todayRes.stdout.toString().trim()) ?? 0;
}

final dailySeq = (todayCommitCount + 1).clamp(1, 98);
final todayDynamicCandidate = int.parse('$todayPrefix${dailySeq.toString().padLeft(2, '0')}');
int newBuildNumber = (currentBuild.toString().length == 10 && currentBuild.toString().startsWith(todayPrefix))
    ? (todayDynamicCandidate > currentBuild + 1 ? todayDynamicCandidate : currentBuild + 1)
    : (todayDynamicCandidate > currentBuild ? todayDynamicCandidate : currentBuild + 1);

// Sincronizar em sequência:
// 1. pubspec.yaml -> version: $targetSemVer+$newBuildNumber
// 2. lib/core/config/app_config.dart -> appVersion, buildNumber, buildDate, releaseNotes
// 3. lib/core/config/app_changelog.dart -> version e buildNumber do topo
// 4. web/version.json -> { version, build, updated_at, notes, changelog }
// 5. web/index.html -> const APP_CURRENT_BUILD = $newBuildNumber;
```

### (b) Snippet JS — Blindagem Anti-Cache (`web/index.html`)
```javascript
const APP_CURRENT_BUILD = 2026111604;

(function initAssetCacheGuard() {
  try {
    const originalFetch = window.fetch;
    if (typeof originalFetch === 'function') {
      window.fetch = function(input, init) {
        try {
          const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (url && (url.includes('AssetManifest') || url.includes('FontManifest') || url.includes('version.json'))) {
            const sep = url.includes('?') ? '&' : '?';
            const bustedUrl = url.includes('_b=') ? url : (url + sep + '_b=' + APP_CURRENT_BUILD);
            return originalFetch.call(this, bustedUrl, Object.assign({}, init || {}, { cache: 'no-store' }));
          }
        } catch (_) {}
        return originalFetch.apply(this, arguments);
      };
    }
  } catch (_) {}
})();
```

### (c) Núcleo Flutter — Detector OTA (`PwaUpdateWrapper._checkForUpdate`)
```dart
// No initState: Timer.periodic(const Duration(minutes: 2), (_) => _checkForUpdate());
// No didChangeAppLifecycleState: if (state == AppLifecycleState.resumed) _checkForUpdate();
Future<void> _checkForUpdate() async {
  if (_isChecking) return;
  _isChecking = true;
  try {
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final uri = kIsWeb
        ? Uri.base.resolve('/version.json?_t=$timestamp')
        : Uri.parse('$cleanBase/version.json?_t=$timestamp');
    final response = await http.get(uri).timeout(const Duration(seconds: 5));
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final serverBuild = int.tryParse(data['build']?.toString() ?? '0') ?? 0;
      final serverVersion = data['version']?.toString() ?? '';
      if (serverBuild > AppConfig.buildNumber) {
        PwaUpdateNotifier.instance.setUpdateAvailable(serverVersion, serverBuild, data);
      } else {
        PwaUpdateNotifier.instance.reset();
      }
    }
  } catch (_) {
  } finally {
    _isChecking = false;
  }
}
```

### (d) Backend / Auditoria — `version.py` (`ReformAI`)
```python
def compute_version_metadata():
    clean_semver = get_base_version()  # lido de package.json ou pyproject.toml
    sha = (os.environ.get("GITHUB_SHA") or os.environ.get("COMMIT_SHA") or get_git_short())[:7]
    build_num = os.environ.get("GITHUB_RUN_NUMBER") or os.environ.get("BUILD_NUMBER") or "dev"
    build_metadata = f"build.{build_num}.{sha}"
    return {
        "version": f"{clean_semver}+{build_metadata}",
        "clean_semver": clean_semver,
        "docker_tag": f"{clean_semver}-build.{build_num}.{sha}",
        "release_tag": clean_semver,
        "git_tag": f"v{clean_semver}",
        "git_sha": sha,
        "build_number": build_num,
    }
# Suporta --github-output para exportar version, clean_semver, docker_tag, release_tag, git_tag, git_sha, build_number
```

### (e) Step no GitHub Actions (antes do `flutter build web`)
```yaml
      - name: Setup Flutter SDK (Versão Pinada)
        uses: subosito/flutter-action@v2
        with:
          flutter-version: "${{ vars.FLUTTER_VERSION || '3.29.3' }}"
          channel: "stable"
          cache: true

      - name: Auto-Versionamento PWA & Build Stamp
        run: |
          cd mobile
          dart run tool/update_version.dart

      - name: Build Flutter Web Release
        run: |
          cd mobile
          flutter build web --release --base-href "/" --dart-define=API_BASE_URL="${{ vars.API_BASE_URL }}"
```

### (f) Splash Prism S Zero-FOUC + `syncPwaThemeColor` no `web/index.html`
```html
<!-- Splash instantânea Prism S sobre #090D16 removida no evento flutter-first-frame -->
<div id="shapelab-splash" style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#090D16;transition:opacity .25s ease;">
  <img src="icons/Icon-192.png" alt="ShapeLab" width="88" height="88" style="filter:drop-shadow(0 0 18px rgba(16,185,129,.35)) drop-shadow(0 0 28px rgba(6,182,212,.25));" />
</div>
<script>
  (function initSplashAndThemeBridge() {
    function hideSplash() {
      var el = document.getElementById('shapelab-splash');
      if (!el) return;
      el.style.opacity = '0';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }
    window.addEventListener('flutter-first-frame', hideSplash, { once: true });
    setTimeout(hideSplash, 6000); // Failsafe para conexões lentas

    window.syncPwaThemeColor = function (isDark) {
      var color = isDark ? '#090D16' : '#F8FAFC';
      document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', color);
      });
      if (document.documentElement) document.documentElement.style.backgroundColor = color;
      if (document.body) document.body.style.backgroundColor = color;
    };
  })();
</script>
```

## 5. Critério de Aceite e Testes Adversariais
1. Executar `dart run tool/update_version.dart` gera `buildNumber` de 10 dígitos (`YYYYMMDDNN < 2147483647`), estritamente maior que o anterior, e atualiza todos os arquivos-alvo em sincronia.
2. Emulação de deploy com `serverBuild > AppConfig.buildNumber` exibe o banner de atualização uma única vez; com `serverBuild <= AppConfig.buildNumber` executa `reset()` sem loop.
3. No backend/CI, `version.py --github-output` e `--docker` produzem tags OCI válidas (`MAJOR.MINOR.PATCH-build.<run>.<sha>`).
4. O `web/index.html` exibe `#shapelab-splash` instantâneo sem flash de tela branca (FOUC) e remove o overlay no primeiro frame do Flutter.
5. **Preservação de Web Push no OTA (`LL-034`):** Caso o PWA utilize Web Push VAPID, registre o worker em escopo isolado (`/push/push-sw.js` com header `Service-Worker-Allowed: /push/`) e faça `if (reg.scope && reg.scope.includes('/push/')) continue;` dentro de `triggerPwaReload()` para nunca destruir inscrições push em updates.
6. **Build `--wasm` + Chunks `deferred as` + Static LCP App Shell (`LL-059`):**
   - Ao habilitar `flutter build web --release --wasm` (exige ausência de `dart:html`/`dart:js`/`dart:js_util`, usando `dart:js_interop`), adicione `Cache-Control: no-cache, must-revalidate` no `firebase.json` (ou equivalente) para `/main.dart.wasm`, `/main.dart.mjs` e `/*.part.*`, pois chunks diferidos não possuem hash de conteúdo no nome.
   - Para otimizar LCP (`< 2.5s`) e CLS (`0`), o `#shapelab-splash` pode evoluir para um **Static LCP App Shell inline** (zero assets externos, Dual-Theme via `prefers-color-scheme`, copy contextual por rota, `<link rel="preconnect">` e fade-out em `flutter-first-frame` com failsafe de `18s`). Mantenha rotas verificadas sincronamente em widget tests como *eager* (não diferidas).
