`PageDots`, kısa bir dizinin kaçıncı sayfasında olduğunu gösteren küçük nokta sırasıdır: bir resim karuselinin altında,
bir hikâyenin yanında, bir tanıtım akışının dibinde. Her sayfa için bir nokta vardır; geçerli olan daha uzundur ve vurgu
rengini alır. İki kipte çalışır. Değişiklik işleyicisi yoksa yalnız konumu gösterir. `onChange` (ya da `bind:value`)
verilince her nokta bir düğme olur; kullanıcı tıklayarak ya da ok tuşlarıyla bir sayfaya atlayabilir.

## Ne zaman kullanılır

- Kullanıcının kaydırarak ya da adım adım geçtiği, numaranın önemli olmadığı birkaç sayfa (2–10): **PageDots**.
- Çok sayfa ya da numarasıyla ulaşılması gereken sayfalar (arama sonuçları, tablolar): **Pagination**.
- Adları olan sıralı iş aşamaları ("Hesap", "Profil", "Bitti"): **Steps** ya da **Stepper**.
- Uzun, kayan bir sayfada bölüm adlarıyla konum: **SectionTimeline**.
- Kaydırma ve otomatik oynatmalı tam bir slayt gösterisi: PageDots'u zaten kendisi çizen **Carousel**.

## Nasıl çalışır

PageDots bir kez çalışır ve her sayfa için bir alt öğesi olan bir `<div>` çizer. `count` ve `value` düz sayı ya da
erişimci olabilir; `count` değişince noktalar yeniden kurulur, `value` değişince yalnız sınıflar ve öznitelikler
yer değiştirir.

- `value` 0'dan başlar ve `0 … count - 1` aralığına sıkıştırılır; aralık dışı bir değer en yakın ucu işaretler.
- Bileşen geçerli sayfayı kendisi tutmaz. Etkileşimli kipte tıklama ya da tuş önce `setValue(i)`'yi (`bind:value`
  bunu kullanır), sonra `onChange(i)`'yi çağırır; sayıyı sen saklar ve `value` olarak geri verirsin.
- Etkileşimli kip bileşen kurulurken bir kez seçilir: `onChange` da `setValue` da yoksa noktalar düz `<span>`'lerdir.
- `dot(index, active)` her noktanın içeriğini değiştirir (bir sayı, küçük bir resim). Noktalar kurulurken nokta başına
  bir kez çağrılır; `active` bir erişimcidir, bu yüzden geçerli sayfayı izleyen içerik için bir fonksiyon döndür
  (`() => (active() ? … : …)`).
- `variant="pill"` (varsayılan) geçerli noktayı uzatır; `"dot"` her noktayı aynı boyda tutar, yalnız rengi değişir.
  Renk `m:color`'dan gelir.

## Prop'lar

- `count` — sayfa sayısı. Zorunlu.
- `value` — geçerli sayfa, 0'dan başlar. Varsayılan `0`.
- `onChange` — `(index) => void`; noktaları düğme yapar.
- `setValue` — aynı çağrı; `bind:value` bunu kullanır.
- `labels` — `{ group?, page?(n), status?(n, count) }`: grubun adı (varsayılan "Pages" / "Sayfalar"), her noktanın adı
  (varsayılan "Page n" / "Sayfa n", n 1'den başlar) ve salt okunur metin (varsayılan "Page n of N" / "Sayfa n / N").
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`.
- `variant` — `"pill"` (varsayılan) ya da `"dot"`.
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"` (dikey bir hikâye ya da slayt yığınının yanında).
- `dot` — `(index, active) => content`, kendi nokta içeriğin.
- `decorative` — konum başka yerde duyuruluyorsa, ekran okuyuculardan gizlenen salt okunur noktalar.
- `disabled` — nokta düğmelerini devre dışı bırakır (sinyal alabilir).
- `class` — gruba eklenen sınıf.

## Örnek

```tsx
import { PageDots, Button } from "march/ui";

function Onboarding(props: { slides: () => unknown[] }) {
  let $page = 0;
  const last = () => props.slides().length - 1;
  return <section class="onboarding">
    {props.slides()[$page]}
    {/* interactive: click or arrow keys jump to a slide */}
    <PageDots count={() => props.slides().length} bind:value={$page} m:color="brand-orange"
      labels={{ group: "Slides", page: (n) => `Slide ${n}` }} />
    <Button variant="primary" disabled={$page === last()} on:click={() => { $page = $page + 1; }}>Next</Button>
  </section>;
}
```

Salt okunur konum, örneğin bir hikâye başlığında: `<PageDots count={5} value={$story} size="sm" />`.

## Erişilebilirlik ve klavye

Etkileşimli: `labels.group` ile adlandırılmış bir `group`; her sayfa için "Page n" adlı bir düğme; geçerli olan
`aria-current="true"` taşır ve Tab sırasındaki tek duraktır. ← / → (dikeyde ↑ / ↓, sağdan sola yazıda yansır) önceki
ya da sonraki sayfaya geçip onu seçer; Home ve End ilk ve son sayfaya gider. Tuşlar uçlarda durur, başa sarmaz; uçtaki bir ok tuşu `onChange`'i aynı sayfayla yeniden çağırmaz.
Noktanın çevresindeki tıklama alanı noktadan büyüktür. Salt okunur: "Page n of N" adlı tek bir `role="img"`, ya da
`decorative` ile tamamen gizli. Hareket azaltılmışsa nokta boyunu canlandırmaz.

## Sık yapılan hatalar

- `value`'yu 1'den başlıyor sanmak: ilk sayfa `0`'dır (Pagination ise 1'den başlar).
- `onChange` olmadan `value={$page}` yazıp tıklamaların çalışmasını beklemek: işleyici yoksa noktalar düğme değildir.
- 30 sayfa için kullanmak: noktalar tıklanamayacak kadar küçülür ve bir şey anlatmaz; Pagination kullan.
- `dot={(i, active) => (active() ? "●" : "○")}` yazmak: fonksiyon bir kez çalışır, işaret hiç değişmez. Bunun yerine
  bir fonksiyon döndür: `dot={(i, active) => () => (active() ? "●" : "○")}`.
