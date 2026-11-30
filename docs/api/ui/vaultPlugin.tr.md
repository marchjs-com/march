`vaultPlugin(options?)`, bir `AppUI`'a **gizli bilgiler için şifreli bir kasa** ve kişinin AI sağlayıcısı başına bir API
anahtarı sakladığı bir **AI anahtarları** paneli ekler. `aiPlugin`'in temelidir: AI sohbeti anahtarlarını bu kasadan okur.

## Ne zaman kullanılır

- IDE'n kişilere kendi AI anahtarlarını (Claude, ChatGPT, Gemini, DeepSeek, Kimi, Mistral, Groq, OpenRouter, Meta, yerel
  bir model...) getirme imkânı veriyorsa ve anahtarları düz metin olarak ya da sunucunda saklamak istemiyorsan.
- `aiPlugin`'den önce ekle: `aiPlugin` `requires: ["march.vault"]` bildirir ve onu bekler.
- Kasaya tek başına ihtiyacın varsa (başka gizli bilgiler için): doğrudan `march/vault`'un `createVault`'unu kullan.

## Nasıl çalışır

Eklentinin kimliği `march.vault`'tur. Etkinleşince `createVault(options)` ile bir kasa ve onun üstünde AI anahtar deposu
`aiKeys(vault)` oluşturur, sonra:

- `"vault"` servisini sağlar: `{ vault, keys, version }`. `version()`, bir anahtar ya da seçim değiştikçe artan bir sayıdır;
  böylece diğer paneller kendilerini yenileyebilir;
- **"Lock the vault"** (Kasayı kilitle) komutunu kaydeder (grup "AI"); yalnızca kasa açıkken kullanılabilir;
- **AI keys** panelini ekler (id `ai-keys`; ilk gösterildiğinde ayrı bir parça olarak yüklenir, yani sayfanın açılışına
  maliyeti yoktur). Kişiye yol gösterir: bir parolayla kasayı oluştur, sonra her sağlayıcı için anahtar ekle, anahtarı
  sağlayıcıya karşı dene, her biri için bir model seç ve bir varsayılan belirle.

Kasanın veriyi nasıl koruduğu (`march/vault`'tan): kişinin parolası anahtarları şifreler (AES-256, 600 000 turluk
PBKDF2); yalnızca şifreli hâli bu tarayıcıda durur. Parola tarayıcı oturumunda bir kez sorulur; 15 dakika
kullanılmazsa ya da tarayıcı kapanınca kasa kilitlenir. Kurtarma yoktur: parola unutulursa yeni kasa oluşturulur. Anahtarlı
istekler tarayıcıdan doğrudan sağlayıcıya gider (sayfanın CSP'sinde o sağlayıcı `connect-src` içinde izinli olmalı) ve
ücret kişinin kendi hesabından düşer.

## Seçenekler

Tüm `VaultOptions`: `name` (veritabanı adı, varsayılan `"march"`), `autoLock` (kullanılmadan geçen ms, varsayılan 15 dakika;
`0` hiç), `iterations` (yeni kasa için PBKDF2 turu, varsayılan 600 000), `minLength` (en kısa parola, varsayılan 10),
`shareTabs` (açık başka sekme açılmış kasayı paylaşır, varsayılan `true`), `memory` (veriyi yalnız bellekte tut, testler
için) ve:

- `panel`: anahtarlar paneli için `{ id?, title?, place? }` (id `"ai-keys"`; `place` dock'ta nereye gideceğini söyler), ya da
  yalnız servis için `false`.

## Örnek

```tsx
import { AppUI, vaultPlugin, aiPlugin, codeEditorPlugin } from "march/ui";

function Ide() {
  let $open = "main.tsx";
  return <AppUI panels={[]} plugins={[
    // the vault first: aiPlugin waits for it
    vaultPlugin({ name: "my-ide", autoLock: 10 * 60 * 1000, panel: { title: "Keys" } }),
    aiPlugin({
      context: () => ({ file: $open, code: "export const x = 1;" }),
      apply: (file, code) => console.log("apply to", file, code),
      open: (id) => { $open = id; },
    }),
    codeEditorPlugin(),
  ]} kit={(kit) => {
    // Read the vault service and show whether it is unlocked.
    const v = kit.service<{ vault: { state: () => string } }>("vault");
    console.log("vault state:", v?.vault.state());
  }} />;
}
```

## Sık yapılan hatalar

- `vaultPlugin` olmadan `aiPlugin` koymak: AI eklentisi hiç başlamaz (konsol uyarısı neyi beklediğini söyler).
- Bir uygulamada istemeden iki kasa adı kullanmak: her `name` ayrı bir veritabanıdır; birinin altına kaydedilen anahtar
  ötekinde görünmez.
- Uygulamanın kayıp parolayı kurtarmasını beklemek: kurtaramaz; kasa silinip yeniden oluşturulmalıdır.
- CSP'yi unutmak: sağlayıcının adresi `connect-src` içinde olmalı, yoksa anahtarı denemek başarısız olur.
