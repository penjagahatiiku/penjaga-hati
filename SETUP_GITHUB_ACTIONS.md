# ✅ GitHub Actions Setup

## 1️⃣ Commit & Push
Jalankan di terminal:
```powershell
git add .github/
git commit -m "ci: add EAS build workflow"
git push origin master
```

## 2️⃣ Set EAS Secret
1. Buka [github.com/penjagahatiiku/penjaga-hati/settings/secrets/actions](https://github.com/penjagahatiiku/penjaga-hati/settings/secrets/actions)
2. **New repository secret:**
   - **Name:** `EAS_TOKEN`
   - **Value:** Token EAS kamu (buat lewat `eas login` atau [dashboard.expo.dev](https://dashboard.expo.dev/settings/tokens))

## 3️⃣ Trigger Build
Push code baru (atau run manually di GitHub Actions tab) → APK akan terbuild cloud → download dari workflow summary.
