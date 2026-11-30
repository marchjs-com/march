`Roadmap`, ürün yol haritası, şirket hikâyesi ya da iş geçmişi için dikey bir zaman çizelgesidir. Her girdinin bir zamanı
("2025 Q1"), başlığı, gövdesi ve durumu vardır: **done**, **now** ya da **next**. Girdilerin yanından bir çizgi iner ve
kullanıcı kaydırdıkça dolar; dolgunun geçtiği her girdinin noktası yanar, güncel ("now") olan nabız gibi atar. Her
başlığın yanında küçük bir durum rozeti bulunur.

## Ne zaman kullanılır

- "Neredeyiz, nereye gidiyoruz": **Roadmap**.
- Kaydırma efekti olmayan, tarihli olayların durağan listesi: `march/ui`'daki **Timeline** (Roadmap, kaydırmayla dolan
  çizgili bir Timeline'dır) ya da dolgusuz aynı görünüm için `<Roadmap scroll={false}>`.
- Ziyaretçinin medya ile birlikte ilerlediği süreç adımları: **ScrollStory**.

## Nasıl çalışır

Bileşen bir kez çalışır. `items`'ı Timeline girdilerine çevirir, arkalarına dikey bir Progress çizgisi çizer ve bölüme
iki kaydırma dinleyicisi bağlar.

- **Durum.** `done` noktayı success, `now` info renginde boyar ve attırır; `next` (`status` yoksa varsayılan) nötrdür.
  Girdiye `is-done` / `is-now` / `is-next` sınıfı eklenir; rozet metni `labels`'tan gelir.
- **Çizgi dolgusu.** Dolgu hareket çekirdeğinin `scrollIndicator`'ıdır (scaleY). Bir ilerleme göstergesi olduğundan
  azaltılmış harekette de çalışır. Dolgu, bölüm görüntü alanını %20'den %75'e geçerken ilerler.
- **Noktalar.** Her kaydırma karesinde her girdinin üst konumu dolgunun ucuyla karşılaştırılır; dolgunun geçtiği girdiler
  noktayı yakan `is-passed` sınıfını alır.
- **Giriş.** Girdiler baştan, art arda kayarak girer (Reveal, `start` efekti); `reveal={false}` kaldırır.
- `scroll={false}` ile çizgi tam doludur ve her nokta durumuna göre biçimlenir; `rail={false}` çizgiyi kaldırır.

## Prop'lar

- `items` — `{ time?, title, body?, status?, icon? }` dizisi. `status`: `"done"`, `"now"` ya da `"next"`; durumu
  olmayan girdide rozet yoktur. `icon` noktanın içeriğini değiştirir.
- `badges` — `true` (varsayılan) başlığın yanında durum rozeti; `false` yok; ya da `(status, text) => node`.
- `scroll` — `false` dolgunun kaydırmayı izlemesini durdurur (varsayılan `true`).
- `rail` — `false` çizgiyi gizler (varsayılan `true`).
- `labels` — durum metinleri `{ done?, now?, next? }`; varsayılanlar "Done", "In progress", "Planned" (çevrilir).
- `reveal` — Reveal seçenekleri ya da `false`.
- `class` — kök `.m-rm` üzerine ek sınıf.

## Örnek

```tsx
import { Roadmap, SiteSection } from "march/landing";

function Plan() {
  return <SiteSection id="roadmap" eyebrow="Roadmap" title="What we ship, and when">
    <Roadmap
      items={[
        { time: "2025 Q1", title: "Public launch", body: "Editor, hosting and the first templates.", status: "done" },
        { time: "2025 Q3", title: "Teams", body: "Shared projects, roles and comments.", status: "now" },
        { time: "2026", title: "Marketplace", body: "Sell your own components.", status: "next" },
      ]}
      labels={{ now: "Building now" }}
    />
  </SiteSection>;
}
```

## Erişilebilirlik ve klavye

Girdiler bir listedir; durum rozet metni olarak yazılır, yani yalnız renge dayanmaz. Çizgi dekoratiftir
(`aria-hidden`). İçinde etkileşimli bir şey yoktur. Azaltılmış harekette girdiler hemen görünür ve dolgu kaydırmayı
yumuşatmadan izler.

## Sık yapılan hatalar

- `status` vermeyip rozet beklemek: durum yoksa rozet yok (nokta nötrdür).
- Kısa bir kapta çok girdi: dolgu aralığı bölümün %20–%75'idir; çok uzun bölüm yavaş dolar, girdileri kısa tut.
- Etkileşimli adım göstergesi olarak kullanmak: seçme ya da tıklama davranışı yoktur.
