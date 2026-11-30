`insert`, bir DOM düğümünün içine **çizilebilen her değeri** koyar: metin, sayı, öğe, dizi ve fonksiyon (kendini güncelleyen
canlı bölge olur). `h()` ve derlenmiş JSX'in çocuklar için kullandığı fonksiyondur. JSX ile oluşturmadığın bir öğenin
içine March içeriği koyman gerektiğinde kendin çağır: üçüncü taraf bir bileşenin kabı, bir `contentEditable` alan, bir
portal kökü, bir yuva (slot).

## Ne zaman kullanılır

- Elinde (bir kütüphaneden ya da `document.querySelector` ile) düz bir DOM öğesi var ve onu March içeriğiyle doldurmak istiyorsun.
- Çocuk ekleyen özel bir çizici ya da alt düzey yardımcı yazıyorsun.
- Tüm uygulama için `render(() => <App />, container)` kullan; o ayrıca sahibi oluşturur ve bir dispose fonksiyonu döndürür.
- Bir bileşenin içinde JSX döndür; `insert` gerekmez.

## Nasıl çalışır

`insert(parent, value, before = null, owned?)`, `value`'yu `parent` içine, `before` düğümünün önüne ekler (`null` ise sona):

- **metin, sayı, bigint** → bir metin düğümü.
- **`null`, `undefined`, `true`, `false`** → hiçbir şey.
- **bir DOM düğümü** → olduğu gibi eklenir (`DocumentFragment` çocuklarını ekler).
- **bir dizi** → her girdi sırayla, özyinelemeli eklenir.
- **bir fonksiyon** → **canlı bölge**. March onu bir etki içinde çalıştırır ve döndürdüğünü yerinde tutar. Sonuç metin
  olduğu sürece tek bir metin düğümü yerinde güncellenir; düğüme, diziye ya da hiçbir şeye dönünce bölgenin sonunu boş bir
  yorum işaretler ve işaretçilerin arasındaki düğümler her değişiklikte değiştirilir. JSX'teki `{count()}` ya da
  `{cond ? <A/> : <B/>}` böyle çalışır.
- başka her şey metin olarak gösterilir ve geliştirmede uyarı verilir ("cannot render value").

Canlı bölgenin etkisi **geçerli sahibin** altında oluşturulur; bu yüzden `insert`'i bir sahip varken çağır (bileşen ya da
`render` içinde); sahip yok edilince bölge ve işaretçileri kaldırılır. Sahip yoksa bölgeyi temizleyecek bir şey yoktur.
Sayfadan çıkan düğümler önce çıkış geçişlerini bitirir.

## Parametreler

- `parent` — içine eklenecek düğüm (genelde bir Element ya da fragment).
- `value` — eklenecek şey (yukarıda).
- `before` — `parent`'ın, önüne eklenecek çocuğu; `null` (varsayılan) sona ekler.
- `owned` — dahili: bölge, kendi sahibinin oluşturduğu bir öğenin içindeyse derleyici tarafından verilir; bölge kendi
  kaldırmasını kaydetmez.

## Dönüş değeri

`void`.

## Örnek

```tsx
import { insert } from "march";

// a container created outside March, e.g. by a charting library
const tooltipHost = document.querySelector("#tooltip") as HTMLElement;

function TooltipFiller(props: { text: string; count: number }) {
  // the text is live: it updates when props.text or props.count change
  insert(tooltipHost, () => `${props.text} (${props.count})`);
  // March content goes in as well
  insert(tooltipHost, <strong>!</strong>);
  return null;
}
```

## Sık yapılan hatalar

- Fonksiyon yerine bir okumanın sonucunu vermek: `insert(el, count())` o anki sayıyı bir kez yazar. Canlı bölge için
  `insert(el, count)` ya da `() => count()` ver.
- Hiçbir sahibin olmadığı yerde `insert` çağırıp temizlememek: bölge sızar. `render()` kullan ya da bir bileşen içinde çağır.
- HTML ayrıştırmak için kullanmak: metinler her zaman metindir; March'ta HTML metni ekleme yoktur.
