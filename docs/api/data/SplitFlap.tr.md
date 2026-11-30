`SplitFlap`, kanatlı bir tabela çizer: tren garının ya da havalimanının takırdayan kalkış tabelası. Her hücre bir
kanat makarasıdır (bir boş kanat, harfler, rakamlar ve birkaç işaret). Değer değişince her hücre yeni karakterini
gösterene kadar kanat kanat ileri döner; hücreler birbiri ardına başlar ve her kanadın üst yarısı hareket motorunda
menteşenin üzerinden katlanır. Ekran okuyucular metni bir kez alır, aradaki kanatları hiç duymaz.

## Ne zaman kullanılır

- Arada bir değişen ve istasyon tabelası hissi vermesi gereken harf ve sözcükler: hedef, kapı, durum, günün sözcüğü:
  **SplitFlap**.
- Yalnızca sayılar (sayaç, saat): `variant="flip"` ile **Odometer** ya da **FlipClock**. Onlar rakamları yukarı ve
  aşağı yuvarlar; kanat makarası yalnızca ileri döner.
- Uzun ya da kayan ileti: **DotMatrix**.
- Saniyede pek çok kez değişen metin: düz metin; bir tabelanın dönmeye zamana ihtiyacı vardır.

## Nasıl çalışır

`SplitFlap`, her karakter için bir `m-flap-cell` ve ekran okuyucular için görsel olarak gizli bir metin taşıyan bir
`<span class="m-flap">` döndürür. Hücreler bir kez yaratılır ve sayıları değişmedikçe yeniden kullanılır.

- **Metin.** `value` metne çevrilir. Küçük harfi olmayan bir makarada (varsayılan `FLAP_REEL`) sayfanın dilinde büyük
  harfe çevrilir; Türkçe bir sayfada `i`, `İ` olur. Boş kanatla `length` hücreye kesilir ya da tamamlanır ve `align`
  ile yerleştirilir.
- **Dönüş.** Her hücrenin hedefi, karakterin makaradaki yeridir. Makara yalnızca ileri gider: `Z`'den `A`'ya geçerken
  rakamlardan ve işaretlerden geçip boş kanattan başa döner. Her kanat `flapTime` ms sürer; duran bir hücre başlamadan
  önce `sıra × stagger` ms bekler. Dönüşün ortasında gelen yeni değerde her makara, gerçek bir tabelada olduğu gibi
  gösterdiği kanattan dönmeye devam eder.
- **Makarada olmayan karakterler** (emoji, kendi `chars`'ında olmayan bir harf) kanatsız, hemen gösterilir.
- Hareket motorundaki tek bir kare döngüsü bütün dönen hücreleri sürer; genel hız, duraklatma, azaltılmış hareket ve
  ekran dışında durma geçerlidir. Bütün hücreler yerine oturunca ve bileşen kaldırılınca durur.
- İlk değer ve `length` büyüyünce eklenen hücreler hemen görünür; yalnızca sonraki değişiklikler döner.
  `motion={false}` ya da azaltılmış hareket her değişikliği hemen gösterir.

## Prop'lar

- `value` — metin (canlı); sayı olduğu gibi yazılır.
- `length` — hücre sayısı; uzun metin kesilir, kısa metin tamamlanır. Varsayılan: metin kadar (en az 1).
- `align` — `length`'ten kısa metin için `"start"` (varsayılan), `"center"` ya da `"end"`. Soldan sayar.
- `chars` — dönüş sırasıyla makara, boş kanat başta. Varsayılan `FLAP_REEL`. Küçük harfli makara harf büyüklüğünü
  korur.
- `flapTime` — kanat başına ms. Varsayılan 70 (en az 10).
- `stagger` — komşu hücrelerin başlaması arasındaki ms. Varsayılan 45.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"` ya da px cinsinden hücre yüksekliği (8–400).
- `color` — karakterlerin tema renk belirteci. Varsayılan: tablonun beyaz mürekkebi.
- `frame` — hücrelerin çevresindeki tabla. Varsayılan true.
- `live` — `"polite"` tabela yerine oturunca metni bir canlı bölgede duyurur; `"off"` (varsayılan) duyurmaz.
- `motion` — `false` / `"none"`: kanat dönmez.
- `label` — metinden önceki erişilebilir ad. Varsayılan "Board".
- `class` — köke eklenen sınıf.

## Olaylar

- `onSettle(text)` — kanatlı bir değişiklikten sonra her hücre karakterine ulaştı; gösterilen metni kırpılmış olarak
  alır. Metin hareket kapalıyken ya da azaltılmış harekette değiştiğinde de çağrılır (metin başına bir kez). İlk metin için
  çağrılmaz.

## Örnek

```tsx
import { SplitFlap } from "march/data";
import { For } from "march";

function DepartureBoard(props: { flights: () => { id: string; time: string; city: string; gate: string }[] }) {
  return <div class="board">
    {/* a timetable is one board per field, so columns stay aligned */}
    <For each={props.flights} key="id">{(f) => <div class="board-row">
      <SplitFlap value={() => f().time} length={5} size="sm" />
      <SplitFlap value={() => f().city} length={12} size="sm" label="Destination" />
      <SplitFlap value={() => f().gate} length={3} align="end" size="sm" color="warning" label="Gate" />
    </div>}</For>
  </div>;
}
```

## Erişilebilirlik ve klavye

Hücreler ekran okuyuculardan gizlidir; görsel olarak gizli bir metin hedef metni hemen "<label>: <metin>"
(`Board: İSTANBUL`) diye söyler; aradaki kanatlar hiç okunmaz. `live="polite"` ile bu metin nazik bir canlı bölgededir
ve yalnızca tabela yerine oturunca doldurulur; değişiklik bir kez duyurulur. Tabela odak almaz. Kartlar iki temada da
koyu kalır; üzerinde karşıtlığı koruyan bir `color` seç.

## Sık yapılan hatalar

- Varsayılan makarayla küçük harf görmeyi beklemek: metin büyük harfe çevrilir. Küçük harfli kendi `chars`'ını ver.
- Boş kanadı başta olmayan bir makara: tamamlama için ilk kanat kullanılır; başa bir boşluk koy.
- Büyük bir makara ve yavaş bir `flapTime` ile uzun `length`: bir hücre 50 kanattan geçmek zorunda kalabilir;
  tabelaları kısa tut ya da hızlandır.
- `onSettle`'ı "değer değişti" olarak kullanmak: her yeni metin için bir kez çağrılır (hareket kapalıyken metin gösterilir
  gösterilmez), ama ilk metin için çağrılmaz. Değişiklikler için değerin kendisini izle.
