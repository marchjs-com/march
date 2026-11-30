`Widget`, bir **widget noktasını** çizer: uygulamanın herhangi bir yerinin kaydedebildiği sağlayıcıların içerik verdiği
adlandırılmış yuva (`widgetPoint` ile yapılır). Ona nokta(lar)ı ve bir `input` verirsiniz (gösterilecek şey: dosya, ileti,
kod bloğu); o da bu girdi için en iyi sağlayıcıyı seçer, çağırır ve sonucu, başka kodun eklediği araç çubuğu eylemleriyle
birlikte ekrana koyar.

## Ne zaman kullanılır

- Bir bileşen, başka kodun değiştirebileceği ya da genişletebileceği içerik göstermeli: bugün kopyala ve tam ekran
  eylemleri olan, yarın "çalıştır" düğmesi kazanabilen kod görünümü, dosya türü başına çizicisi olan dosya önizlemesi:
  **Widget**.
- Bilinen verinin sabit görünümü: sıradan bir bileşen yazın; `Widget` yalnız genişletme amaç olduğunda yerini hak eder.
- Yuvanın kendisini tanımlamak: `widgetPoint(id, { defaults })`; `Widget` yalnızca çizer.

## Nasıl çalışır

`Widget` bir kez çalışır ve `<div class="m-widget" data-widget="<seçilen sağlayıcının id'si>">` döndürür. İçinde üç reaktif
parça tutulur:

1. **Ana sağlayıcı.** Tüm `sources`'ın `slot`'u `"main"` (varsayılan) olan ve `when(input)`'u girdiyi kabul eden (ya da `when`'i
   olmayan) sağlayıcıları arasından en yüksek `order`'lı seçilir; eşitlikte en son kaydedilen kazanır, böylece sonradan
   gelen sağlayıcı varsayılanın yerini alır. Hiçbiri uymazsa widget hiçbir şey çizmez.
2. **Eylem sağlayıcıları.** Girdiyi kabul eden, `slot: "action"` olan sağlayıcılar, `order`'a göre sıralı.
3. **Girdi.** `props.input` canlı okunur: değişince ana sağlayıcı yeniden seçilir ve `render` yeni girdi için yeniden
   çağrılır. Kayıtlı sağlayıcıların değişmesi de (bir eklenti sonradan yüklenir) yeniden çizer.

Seçilen sağlayıcının `render(input, ctx)`'i izleme olmadan çağrılır; yani her değişimde bir kez çizer. `ctx.input` girdi,
`ctx.actions()` çizilmiş eylem denetimleridir; nereye gidecekleri ana sağlayıcıya aittir (genelde bir araç çubuğu).
`data-widget` özniteliği çizen sağlayıcının id'sini taşır; biçimlendirme ve testler için kullanışlıdır.

## Prop'lar

- `sources` — çizimin alınacağı widget noktaları (dizi: bir widget birkaç noktayı birleştirebilir).
- `input` — sağlayıcıların aldığı, noktaların girdi türünde değer. Canlıdır: `input={{ source: $code, lang: "tsx" }}`.
- `class` — köke eklenen sınıflar (her zaman `m-widget` vardır).

## Örnek

```tsx
import { widgetPoint, Widget } from "march/ui";

interface Snippet { source: string; lang: string }

const snippetView = widgetPoint<Snippet>("snippet-view", {
  // the default body: it places the actions in a row above the code
  defaults: [{
    id: "plain",
    render: (s, ctx) => <div>
      <div class="actions">{ctx.actions()}</div>
      <pre>{s.source}</pre>
    </div>,
  }],
});

// a contributed action, available to every snippet
snippetView.provide({
  id: "copy",
  slot: "action",
  order: 1,
  render: (s) => <button on:click={() => navigator.clipboard.writeText(s.source)}>Copy</button>,
});

export function SnippetBox() {
  let $code = "let $n = 0;";
  return <div>
    <textarea bind:value={$code} />
    {/* redraws when $code changes */}
    <Widget sources={[snippetView]} input={{ source: $code, lang: "ts" }} />
  </div>;
}
```

## Erişilebilirlik ve klavye

`Widget` kendi başına rol ya da davranış eklemez: gördüğünüz şeyin erişilebilirliği sağlayıcıların çıktısından gelir. Eylem
denetimlerine etiketli gerçek düğmeler verin ve araç çubuğunu mantıklı bir Tab sırasında tutun (ana sağlayıcı
`ctx.actions()`'ı oraya koyar).

## Sık yapılan hatalar

- Birden fazla ana sağlayıcının çizilmesini beklemek: yalnız biri (en iyi eşleşen) çizilir; eklemeler için `slot: "action"`
  kullanın.
- `ctx.actions()`'ı yok sayan sağlayıcı: nokta için kaydedilen eylemler hiç görünmez.
- Hiçbir şey değişmemişken her çizimde elle yeni `input` nesnesi üretmek: her yeni nesnede yeniden çizer; girdiyi kararlı
  tutun (sinyal ya da türetilmiş değer).
- Kaynaksız `Widget`: `sources={[]}` ile hiçbir şey çizilmez.
