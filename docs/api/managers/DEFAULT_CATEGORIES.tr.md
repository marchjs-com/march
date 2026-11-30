`DEFAULT_CATEGORIES`, onay yöneticisinin başladığı onay kategorileri listesidir. Her kaydın bir `id`'si, İngilizce
`title` ve `description` alanları (onay arayüzü bunları çevirir) ve birinde `required: true` vardır. Bunu bir başlangıç
noktası olarak kullanırsınız: gösterin, genişletin ya da kendi kategorilerinizi yapılandırırken süzün.

## Ne zaman kullanılır

- Kendi kümenizi tanımlamak için: `configureConsent({ categories: [...DEFAULT_CATEGORIES, { id: "chat", title: "Live
  chat", description: "…" }] })`.
- Kullanmadığınız bir kategoriyi çıkarmak için: `DEFAULT_CATEGORIES.filter((c) => c.id !== "marketing")`.
- Standart kimlikleri ve metinleri okumak için, örneğin bir testte ya da politika sayfasında.

## Beş kategori

- `necessary` — "Strictly necessary": oturum açma, güvenlik ve onay tercihinin kendisi. `required: true`; yani hep
  açıktır ve reddedilemez.
- `preferences` — dil, tema ve yerleşim gibi ayarları hatırlar.
- `analytics` — anonim kullanım istatistikleri ve hata raporları.
- `marketing` — siteler arası ölçülen kişiselleştirilmiş içerik ve reklam.
- `thirdParty` — başka sağlayıcılardan gömülü harita, video ve widget'lar; kendi çerezlerini koyabilirler.

Yalnız `necessary` zorunludur; diğer dördü kişi kabul edene kadar reddedilmiş başlar.

## Nasıl çalışır

Sabit olarak dışa aktarılan düz bir dizidir ve onay yöneticisinde `config.categories` için varsayılan değerdir. Onay
yöneticisi geçerli kimlik kümesini yürürlükteki listeden kurar: yalnız bu kimlikler kaydedilebilir ya da sorgulanabilir;
listede olmayan kimlik verilmemiş sayılır. `required` kayıtlar `has()` içinde ve saklanan seçimlerde hep true'dur.

## Örnek

```ts
import { configureConsent, DEFAULT_CATEGORIES } from "march/managers";

configureConsent({
  categories: [
    ...DEFAULT_CATEGORIES.filter((c) => c.id !== "marketing"), // we show no ads
    { id: "chat", title: "Live chat", description: "Support chat from our provider; it may set cookies." },
  ],
});
```

## Sık yapılan hatalar

- Dışa aktarılan diziyi yerinde değiştirmek: önce kopyalayın (`[...DEFAULT_CATEGORIES]`).
- `categories` değerini hiç `required` kaydı olmadan değiştirmek: hiçbir şey "hep açık" işaretlenmez.
- Listeye koymadığınız bir kategoriyi sorgulamak (`consent.has("chat")`).
