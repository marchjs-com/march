`Tab`, bir `<Tabs>`'ın tek sekmesini JSX içinde tanımlar: id'si, etiketi ve alt öğe olarak panelinin içeriği. Kendisi
hiçbir şey çizmez. `<Tabs>`'ın sekme şeridini kurmak için okuduğu küçük bir tanım nesnesi döndürür; alt öğeler yalnız o
sekme etkin olunca çizilir. Sekmelerin bir nesne dizisi yerine işaretleme olarak yazılabilmesi için vardır; iki biçim de
aynı sekmeleri üretir.

## Ne zaman kullanılır

- İçeriğini JSX içinde yazdığın sekmeler: `<Tabs><Tab id label>…</Tab></Tabs>`.
- Veriden gelen sekmeler (bir dosya listesi, bir sunucu yanıtı): bunun yerine **Tabs**'a `tabs={…}` ver.
- Asla `<Tabs>` dışında: tek başına işe yarar bir şey çizmez.

## Nasıl çalışır

`Tab` prop'larını tanım nesnesine getter olarak kopyalar; böylece `label={$name}` ya da `badge={() => count()}` canlı
kalır. `children`'ı bir fonksiyona sarar. March'ta alt öğeler tembel olduğu için panel içeriği `<Tabs>` kurulurken
değil, yalnız sekme gösterilince oluşturulur; başka bir sekme seçilince atılır. `<Tab>` alt öğeleri `.map()` ile de
üretilebilir; Tabs bu liste değiştikçe onu izler.

## Prop'lar

- `id` — Tabs içinde benzersiz id; `value`, `onChange` ve `query` parametresi bunu kullanır. Zorunlu.
- `label` — sekmenin metni ya da düğümü (ya da erişimci). Zorunlu.
- `children` — sekme etkinken çizilen panel içeriği.
- `icon` — etiketten önce bir ikon.
- `badge` — etiketin yanında bir sayı; `0` ve `null` gizler.
- `title` — sekmenin ipucu (örneğin neden devre dışı olduğu).
- `disabled` — sekme seçilemez, odak almaz.
- `hidden` — sekme şeritten çıkarılır.
- `dirty` — "kaydedilmemiş değişiklik" noktasını gösterir.
- `closable` — bir kapatma işareti gösterir; o ve Delete tuşu Tabs'ın `onClose(id)`'sini çağırır.

## Örnek

```tsx
import { Tabs, Tab } from "march/ui";
import { code, eye } from "march/icons";

function FileView(props: { source: () => string; valid: () => boolean }) {
  return <Tabs label="File">
    <Tab id="code" label="Code" icon={code}><CodeView code={props.source()} /></Tab>
    {/* disabled until the file parses; the tooltip says why */}
    <Tab id="preview" label="Preview" icon={eye} disabled={!props.valid()}
      title={props.valid() ? null : "Fix the errors first"}>
      <Preview source={props.source()} />
    </Tab>
  </Tabs>;
}
```

## Sık yapılan hatalar

- `<Tab>`'ı `<Tabs>` dışında çizmek: bir öğe değil tanım nesnesi döndürür, ortaya işe yarar bir şey çıkmaz.
- Aynı `id`'li iki sekme: seçim ve URL parametresi onları ayırt edemez.
- Panelin durumunun geçişte korunmasını beklemek: sekmeden çıkılınca içerik atılır.
