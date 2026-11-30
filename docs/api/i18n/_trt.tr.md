`_trt(root)`, `march build`'in `i18n` seçeneğiyle derlenen uygulamaların derleyici çıktısıdır. Kopyalanan bir şablonun
sabit metinlerini etkin dilde tutar. Onu siz çağırmazsınız; çağrıyı derleme yazar.

## Neden var

i18n derlemesinde insanların okuduğu her şey etkin dili izler; anahtar, metnin kaynaktaki hâlidir (bkz. `_tr`). Her metin
bir `_tr("…")` çağrısına dönüşebilirdi; ama bu, sayfanın her sabit metnini koda çevirir. Bir başlık, bir paragraf ve bir
düğme yazısı, birkaç baytlık şablon verisi olmaktan çıkıp her biri canlı bir bağa dönüşür. Büyük bir sayfada bu,
kilobaytlarca fazla betik demektir.

`march build` (`i18n` açıkken) bunu başka yoldan yapar. Yerel bir öğenin sabit metinleri ve sabit metin öznitelikleri,
i18n'siz bir derlemedeki gibi öğenin şablonunda kalır. Sonra kopya `_trt`'ye verilir:

```tsx
// Sizin yazdığınız:
<section title="Ayarlar"><h2>Başlık</h2><button>Tamam</button></section>
// Derlemenin ürettiği (kabaca): bu metinlerle bir şablon ve _$t1(_trt)
```

Böylece sayfa her metni bir kez, veri olarak taşır. Bedeli metin başına kod değil, şablon başına bir çağrıdır.

## Nasıl çalışır

1. Bir kopya yapıldığında `_trt` onu, içine henüz bir şey eklenmeden önce bir kez dolaşır ve şunları kaydeder:
   - harf içeren her metin düğümü;
   - her `title`, `placeholder`, `alt`, `aria-label`, `aria-description` ve `label` özniteliği.
   Anahtar, metnin kırpılmış hâlidir. Uçlardaki boşluklar ayrı tutulur; böylece `" Merhaba "` komşularına bitişik kalır.
2. Her kopya için tek bir etki (effect), kaydedilen her metni etkin dilde gösterir: `_tr(anahtar)`, boşlukları yerine
   konarak. Bir düğümü ya da özniteliği yalnız değer değiştiğinde yazar. Sayfanın yazıldığı dilde bu, hiçbir şey
   yazılmaması demektir.
3. `setLocale("en")` bu etkileri yeniden çalıştırır ve yalnızca metinler değişir. Hiçbir şey yeniden çizilmez; odak,
   girilen değerler ve bileşen durumu yerinde kalır.

İçinde canlı değer olan metinler (`Gönder ({count})`) kendi yolunu (`_trf`) izler: değer, çevirinin koyduğu yere
yerleşir. Bileşenlerin metin prop'ları (`<Button label="Kaydet">`) `_tr`'den geçer.

## Parametreler

- `root` — şablon kopyası (alt ağacıyla birlikte bir öğe).

## Döndürdüğü

Hiçbir şey. Etki, yalnız kopyada çevrilecek bir metin varsa kurulur. Kopyayı yapan bileşene aittir ve onunla birlikte
kaldırılır.

## Örnek

```ts
// march.config.js: uygulamanın kendi dosyalarının gösterdiği her metin seçilen dili izler
export default { i18n: { exclude: ["src/bench/"] } };
// kaynak metinle anahtarlanmış bir çeviri paketi:
messages("en", { "Başlık": "Heading", "Tamam": "OK", "Ayarlar": "Settings" });
await setLocale("en"); // başlık, düğme ve bölümün başlığı yerinde değişir
```
