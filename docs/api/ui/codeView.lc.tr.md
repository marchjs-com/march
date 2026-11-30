`codeView`, bir **widget noktasıdır**: March'ın playground ve örneklerindeki her "Kod" sekmesinin çizdiği adlandırılmış bir
yuva. Varsayılan olarak kodu `CodeViewer` ile (salt okunur, sözdizimi renkli) ve iki eylemle gösterir: **Kopyala** ve **Tam
ekran**. Bir nokta olduğu için uygulamanın başka bir yeri farklı bir ana widget'ı (örneğin canlı bir editörü) *sağlayabilir*
ve tüm Kod sekmeleri hiçbiri değiştirilmeden aynı anda ona geçer.

## Ne zaman kullanılır

- Kaynak kod gösteren bir sayfa yazıyorsanız ve araçlarıyla standart görüntüleyiciyi istiyorsanız: noktayı
  `<Widget sources={[codeView]} input={{ source, lang }} />` ile çizin.
- Uygulamadaki tüm kod görünümlerinin editöre, fark görünümüne ya da başka bir şeye dönüşmesini istiyorsanız: bir sağlayıcı
  kaydedin: `codeView.provide({ id: "editor", render: (input, ctx) => ... })`.
- Nokta ve eylem olmadan tek bir salt okunur kod bloğu için: doğrudan `CodeView` bileşenini kullanın.

## Nasıl çalışır

`widgetPoint("code-view", { defaults })` üç varsayılan sağlayıcılı noktayı oluşturur (ya da zaten oluşmuşsa onu döndürür):

- `viewer`: ana widget, `CodeViewer`.
- `copy`: `input.source` için kopyalama düğmesi olan bir eylem yuvası (sıra 10).
- `fullscreen`: aynı noktayı tam boy bir pencerede açan eylem yuvası (sıra 20); orada `expanded: true` verilir, böylece tam
  ekran düğmesi kendini gizler.

Girdide `source` ve `lang` (zorunlu), ayrıca isteğe bağlı `files` (çok dosyalı örneğin diğer dosyaları: bir dosya seçici
belirir), `apply(src)` ve `reset()` (canlı editörler demoyu yeniden çalıştırmak ve geri dönmek için çağırır), `readOnly` ve
`expanded` bulunur. `provide(...)` ile eklediğiniz bir ana sağlayıcı varsayılan görüntüleyicinin yerini alır (en yüksek
`order` kazanır, eşitlikte sonra kaydedilen) ve `provide` onu yeniden kaldıran bir fonksiyon döndürür.

## Örnek

```tsx
import { Widget, codeView } from "march/ui";

// The standard code tab: coloured code with Copy and Fullscreen
export const CodeTab = () => (
  <Widget
    sources={[codeView]}
    input={{
      source: "let $count = 0;\nconst inc = () => $count++;",
      lang: "tsx",
      files: [{ name: "styles.css", source: ".box { gap: 1rem }", lang: "css" }],
    }}
  />
);

// Somewhere at start-up: replace the viewer by your own editor everywhere
const stop = codeView.provide({ id: "editor", render: (input) => <MyEditor code={input.source} lang={input.lang} onChange={input.apply} /> });
// stop();  // puts the default viewer back
```

## Sık yapılan hatalar

- Sağlayıcınızın `order`'a bakmadan kazanmasını beklemek: ana sağlayıcılar arasında en yüksek `order` kazanır, eşitlikte
  sonra kaydedilen; varsayılan görüntüleyicinin sırası 0'dır.
- `ctx.actions()` çağırmayan özel bir ana widget yazmak: Kopyala ve Tam ekran düğmelerini ana widget'ı çizen kişi çizer;
  istediğiniz yerde `ctx.actions()` çağırın (CodeViewer bunları kod görünümünün araç çubuğuna koyar).
- `lang`'ı unutmak: zorunludur (renklendirmeyi seçer ve tam ekran penceresinin başlığını verir).
- Noktayı kod olmayan bir şey için kullanmak; Kod sekmesinin `CodeViewInput`'una özeldir.
