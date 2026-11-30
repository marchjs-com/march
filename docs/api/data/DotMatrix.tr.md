`DotMatrix`, bir LED nokta vuruşlu ekran çizer: otobüsün önündeki hedef tabelası, borsa bandı, skor tabelası, "şimdi
çalıyor" levhası. Metin ve sayılar 5×7'lik bir nokta yazı tipiyle (yazdırılabilir ASCII, Türkçe harfler Ç Ğ İ Ö Ş Ü ç
ğ ı ö ş ü ve °, ayrıca eklediğin glifler), her temada koyu kalan bir gövdenin içinde, sönük noktalardan oluşan soluk
bir ızgaranın üzerinde yanan noktalar olarak yazılır. Yeni bir değer silinerek ya da dağılarak gelir; pencereden uzun
metin kayan yazı gibi akar.

## Ne zaman kullanılır

- Kısa ve değişen metin ya da sayılar için eski usul ya da tabela görünümü: kalkışlar, skorlar, fiyatlar, durum
  satırı: **DotMatrix**.
- İstasyon tabelasında dönen harfler: **SplitFlap**. Yuvarlanan çarklarda sayılar: **Odometer**.
- İnsanların hızla okuması ya da kopyalaması gereken önemli bilgi (hata, adres): düz metin. Nokta yazı daha yavaş
  okunur, kayan nokta yazı daha da yavaş.

## Nasıl çalışır

`DotMatrix`, viewBox'ı nokta cinsinden ölçülen (her nokta bir birim, 7 satır yükseklik) tek bir SVG taşıyan bir
`<div class="m-dm">` döndürür. Hiç yeniden çizilmez: bir şey değişince iki yol (sönük ızgara ve yanan noktalar)
yeniden hesaplanır.

- **Metin.** `value` metin ya da sayı olabilir; sayı `format` ile biçimlenir (varsayılan: sayfanın dilinde
  `Intl.NumberFormat`). Her karakter 5 nokta sütunu olur (`glyphOf`), karakterler arasında `spacing` boş sütun bulunur
  (`textColumns`). Bilinmeyen karakterler içi boş bir kutu olarak çizilir.
- **Pencere.** `columns` genişliği karakter olarak belirler; verilmezse pencere metin kadar geniştir. Kısa metni
  `align` yerleştirir ve mantıksaldır: sağdan sola sayfada `"start"` sağ taraftır.
- **Değişim.** Yeni değer eski tabeladan yenisine geçer: `"wipe"` sütun sütun (başlangıç tarafından), `"dissolve"`
  sabit rastgele bir sırayla nokta nokta ya da `"none"`. Değişimin ortasında gelen değer, tabelanın o anki hâlinden
  başlar.
- **Kayma.** Pencereden geniş metin, üç karakterlik bir boşlukla döngü hâlinde, saniyede `speed` sütun, her seferinde
  bir tam nokta sütunu sola kayar. Yeni bir metin önce `hold` ms durur. Kayma, işaretçi tabelanın üzerindeyken
  (`pauseOnHover`), `paused` doğruyken ve tabela ekran dışındayken durur. Yazı tipi soldan sağa okunduğu için her zaman
  sola kayar.
- `motion={false}` ya da azaltılmış hareket: yeni değerler hemen gelir, metnin başı yerinde durur.
- Zamanlayıcılar ve kare çağrıları bileşene aittir; bileşen kaldırılınca durur.

## Prop'lar

- `value` — metin ya da sayı (canlı).
- `format` — sayılar için `(n) => metin` ya da `Intl.NumberFormat` seçenekleri.
- `columns` — karakter cinsinden pencere genişliği. Varsayılan: metin kadar (en az bir karakter).
- `align` — pencereden kısa metin için `"start"` (varsayılan), `"center"` ya da `"end"`.
- `scroll` — `"auto"` (varsayılan, pencereden geniş metni kaydırır) ya da `false` (pencerenin sonunda keser).
- `speed` — saniyede nokta sütunu olarak kayma hızı. Varsayılan 18.
- `paused` — kaymayı olduğu yerde durdurur. Varsayılan false.
- `pauseOnHover` — işaretçi tabelanın üzerindeyken duraklatır. Varsayılan true.
- `hold` — yeni metnin kaymadan önce durduğu ms. Varsayılan 1200.
- `spacing` — karakterler arasındaki boş nokta sütunu, 0–4. Varsayılan 1.
- `glyphs` — yazı tipinin önüne geçen kendi karakterlerin: `{ "♥": [".#.#.", "#####", …] }` (5'lik 7 satır; boşluk ve
  `.` dışındaki her karakter yanar) ya da 5 sütun sayısı (bit 0 en üst satır).
- `dot` — `"round"` (varsayılan) ya da `"square"`.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"` ya da px cinsinden nokta aralığı.
- `color` — yanan noktaların tema renk belirteci. Varsayılan: kehribar (temanın uyarı rengi).
- `transition` — `"wipe"` (varsayılan), `"dissolve"` ya da `"none"`. `duration` — ms cinsinden süresi (420).
  `easing` — yumuşatma adı ya da belirteci (`"out"`).
- `parts` — `{ off, glow, bezel }`: sönük noktalar, yanan noktaların ışıltısı, koyu gövde. Hepsi varsayılan açık.
- `motion` — `false` / `"none"`: geçiş yok, kayma yok.
- `label` — metinden önceki erişilebilir ad. Varsayılan "Display".
- `class` — köke eklenen sınıf.

## Örnek

```tsx
import { DotMatrix } from "march/data";
import { Button } from "march/ui";

function Departures(props: { next: () => { line: string; to: string; mins: number } }) {
  let $paused = false;
  const text = () => `${props.next().line} ${props.next().to}  ${props.next().mins} MIN`;
  return <div class="departures">
    {/* 16 characters wide: longer destinations scroll; the label tells screen readers what the board is */}
    <DotMatrix value={text} columns={16} label="Next bus" paused={$paused} transition="dissolve" />
    <Button variant="ghost" size="sm" pressed={$paused} on:click={() => { $paused = !$paused; }}>
      {$paused ? "Resume" : "Pause"}
    </Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

Tabela "<label>: <metin>" adını taşıyan bir `role="img"`'dir; örneğin "Next bus: 42 KADIKÖY 3 MIN". Ekran okuyucular
metnin tamamını bir kez duyar, hareket eden noktaları hiç duymaz. Odak almaz. Uzun kayan iletiler için insanlara bir
duraklatma denetimi ver (örnekteki gibi): üzerine gelince durma klavye ve dokunmatik kullananlara yardım etmez. Koyu
gövde üzerinde yeterli karşıtlığı olan bir `color` seç (kehribar, success, danger, info).

## Sık yapılan hatalar

- Başka yazı sistemlerinin (Kiril, Arap) ya da emojilerin çalışmasını beklemek: ASCII ve Türkçe küme dışındaki
  karakterler, `glyphs` ile eklemedikçe kutu olur.
- Önemli metin için küçük bir `columns` kullanmak: kayan metin zor okunur; elinden geldiğince pencereyi geniş tut.
- Sayıyı kendin metne çevirip yerel biçimi kaybetmek: sayıyı ver ve `format` kullan.
- `label`'ı unutmak: "Display: 42" 42'nin ne olduğunu söylemez.
