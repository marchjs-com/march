`CodeViewer`, `codeView` widget noktasının varsayılan **ana sağlayıcısıdır**: bir kaynak kodu salt okunur ve sözdizimi
renkli çizer; örnek birden çok dosyalıysa üstünde küçük bir dosya seçici de gösterir. Yerine başka bir şey (canlı bir
editör) kaydedilene kadar Kod sekmesinin gösterdiği budur.

## Ne zaman kullanılır

- Kendi kod görünümü sağlayıcınızı yazıyorsanız ve standart görünümü temel almak ya da bazı girdilerde ona dönmek
  istiyorsanız: `render` içinde `CodeViewer(input, ctx)` çağırın.
- Normal bir sayfada kod göstermek için: `CodeViewer`'ı sizin yerinize seçen ve Kopyala ile Tam ekran ekleyen
  `<Widget sources={[codeView]} input={...} />` kullanın.
- Dosya seçicisiz tek düz kod bloğu için: `CodeView` bileşeni.

## Parametreler

`CodeViewer(input, ctx?)` bir fonksiyondur, prop'larla yerleştirdiğiniz bir JSX bileşeni değildir; noktanın girdisiyle çağrılır.

- `input.source`: ana dosyanın kodu.
- `input.lang`: renklendirme dili (`"tsx"`, `"css"`, `"ts"`…).
- `input.files`: ek dosyalar `{ name, source, lang? }`. Varsa, ana dosya önce ("Example" adıyla) ve her ek dosya için bir
  düğme olacak şekilde bir düğme sırası görünür; basılı olan gösterilir. Dosyanın kendi `lang` değeri `input.lang`'dan üstündür.
- `input.expanded`: daha büyük tam ekran görünümünü çizer.
- `ctx`: widget bağlamı; `ctx.actions()` kayıtlı eylem sağlayıcılarını (Kopyala, Tam ekran…) kod görünümünün araç
  çubuğunda çizer. `ctx` yoksa eylem çizilmez.

## Dönüş değeri

Bir öğe: seçili dosyanın kod görünümünü içeren `div.m-code-widget`.

## Nasıl çalışır

Seçili dosya bir sinyalde tutulur; başka bir dosya seçmek kodu yerinde değiştirir. Kod görünümünün yerleşik kopyalama
düğmesi kapalıdır, çünkü nokta kendi Kopyala eylemini sağlar ve bu eylem `input.source`'u (ana dosyayı) kopyalar. Kod,
`CodeView` bileşeniyle o anki dosyanın diliyle renklendirilir.

## Örnek

```tsx
import { codeView, CodeViewer } from "march/ui";

// A provider that shows a banner for large files and falls back to the standard viewer otherwise
codeView.provide({
  id: "big-file-guard",
  order: 5,
  when: (input) => input.source.length > 50_000,
  render: (input, ctx) => (
    <div>
      <p>Large file: coloured view only.</p>
      {CodeViewer(input, ctx)}
    </div>
  ),
});
```

## Sık yapılan hatalar

- Kopyala eyleminin seçicide gösterilen dosyayı kopyalamasını beklemek: ana dosya olan `input.source`'u kopyalar.
- `lang` vermeden çağırmak; girdi tipi bunu zorunlu kılar.
- JSX'te propsuz `<CodeViewer />` diye yerleştirmek: argümanı noktanın `input`'udur; yukarıdaki gibi çağırın ya da `Widget` kullanın.
