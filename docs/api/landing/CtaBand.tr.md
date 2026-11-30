`CtaBand`, sayfa sonuna yakın "başlamaya hazır mısın?" bandıdır: temalı bir arka plan üzerinde başlık, kısa bir alt metin
ve bir ya da birkaç düğme içeren yuvarlak köşeli bir panel. Altbilgiden önceki son itiştir; ziyaretçiden sayfanın konu
ettiği şeyi yapmasını isteyen tek yerdir.

## Ne zaman kullanılır

- Açılış sayfasının kapanış eylem çağrısı ("Ücretsiz başla", "Demo ayarla"): **CtaBand**.
- Sayfanın ilk ekranı: `Hero`.
- Panelsiz, bir bölümün ortasında başlık ve düğmeler: `SectionHead`.
- E-posta kaydı: `Newsletter` (CtaBand onun üstünde durabilir).

## Nasıl çalışır

`CtaBand` bir kez çalışır. Küçük dikey boşluklu bir `SiteSection` kurar; içinde yuvarlak bir `.m-cta-panel`, panelin
içinde de `title`, `lead`, `actions` ve `note` değerlerinizle bir `SectionHead` (boyut `lg`) bulunur. Eylemler olağan
kurala uyar: nesneler düğme olur (`{ label, href, onClick, variant, icon, iconEnd }`), düğümler olduğu gibi geçer, ilki
birincildir. Metinler değer ya da erişimci alır.

`variant` arka planı seçer:

- `gradient` (varsayılan): gren ve işaretçiyi izleyen bir ışıkla marka renk geçişi.
- `mesh`: renk geçişli ağ ve işaretçi ışığı.
- `glass`: noktalar, bir cam katman ve işaretçi ışığı.
- `plain`: sayfa yüzeyinde sakin bir ızgara.
- `video`: metnin arkasında bir `VideoBackground` (marka tonu); `video` (`{ src, poster? }`) gerekir. Verilmezse panel
  videosuz çizilir.

`backdrop={false}` süs katmanlarını kaldırır ve yalın bir panel bırakır. Panel görünüme kayınca bir `Reveal` ile girer
(`reveal`: varsayılan `"scale"`; herhangi bir Reveal efekti, `{ from, to }` ya da `"none"`). Metin varsayılan olarak
ortalıdır; `align="start"` başa hizalar.

## Prop'lar

- `title` (zorunlu) — başlık (metin, düğüm ya da erişimci). `lead` — altındaki metin. `note` — düğmelerin altındaki küçük
  satır ("Kart gerekmez").
- `actions` — düğmeler (`SectionAction` nesneleri ya da düğümler); ilki birincildir.
- `variant` — `"gradient"` (varsayılan), `"mesh"`, `"glass"`, `"plain"` ya da `"video"`. `video` — `video` görünümünün
  videosu.
- `align` — `"center"` (varsayılan) ya da `"start"`.
- `backdrop` — süs katmanları açık / kapalı (varsayılan true).
- `reveal` — panelin girişi (varsayılan `"scale"`).
- `class` — bölüme (`.m-cta`) ek sınıf.

## Örnek

```tsx
import { CtaBand } from "march/landing";
import { arrowRight } from "march/icons";

function EndOfPage() {
  return <CtaBand
    variant="mesh"
    title="Ready to build something fast?"
    lead="Start with the free plan. Upgrade when your team grows."
    actions={[
      { label: "Start free", href: "/start", iconEnd: arrowRight },
      { label: "Talk to us", href: "/contact" },
    ]}
    note="No card needed. Cancel any time."
  />;
}
```

## Erişilebilirlik ve klavye

Başlık bir başlıktır ve düğmeler Tab sırasında normal düğme ya da bağlantıdır. Süs katmanları yardımcı teknolojilerden
gizlenir. Gradient ve video görünümlerindeki metin arka plana karşı kontrast için ayarlanmıştır; temayı değiştirirseniz kendi
marka renklerinizi kontrol edin.

## Sık yapılan hatalar

- `variant="video"` kullanıp `video` vermemek: hata değil, düz bir panel alırsınız; videoyu ekleyin.
- Bir sayfada birkaç `CtaBand`: bandın anlamı kaybolur; sona yakın bir tane kullanın, başka yerlerde `SectionHead`.
- `lead` içine uzun paragraf yazmak: bir cümlede tutun; panel bir eylem çağrısıdır, açıklama değil.
