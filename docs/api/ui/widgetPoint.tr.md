`widgetPoint(id, opts?)`, **başka kodun doldurabileceği, arayüzdeki adlandırılmış bir yuva** oluşturur (ya da bulur). Bir
priz gibi düşünün: bir şeyi çizen yer (kod görüntüleyici, dosya önizlemesi, ileti gövdesi) "burada `code-view` adlı bir nokta
var" der; uygulamanız, bir eklenti ya da sonraki bir özellik dahil herkes, onu belli bir girdi türü için daha iyi çizen ya da
araç çubuğuna düğme ekleyen bir **sağlayıcı** takabilir. Yuva `<Widget>` ile çizilir.

## Ne zaman kullanılır

- İçeriği, düzenlenmeden değiştirilebilmesi ya da genişletilebilmesi gereken bir bileşen kuruyorsunuz: farklı dosya türlerini
  farklı çizen önizleme, özel çizicili ileti gövdesi, katkı eylemleri olan araç çubuğu: **widgetPoint**.
- Veriyi yalnız tek biçimde göstermek istiyorsanız: bir bileşen yazın; noktalar açık uçlu genişletme içindir.
- Hazır bir noktayı yalnızca *kullanan* uygulama geliştiricisiyseniz (örneğin kod görünümününkini): onun üzerinde
  `point.provide(…)` çağırın; nokta oluşturmazsınız.

## Nasıl çalışır

`widgetPoint("code-view", { defaults })` noktaları id'ye göre bir kayıt defterinde tutar: aynı id ile yeniden çağırmak **aynı**
noktayı döndürür (modüller aralarında içe aktarma paylaşmadan onu isteyebilir; sonraki çağrıların `opts`'ı yok sayılır). Bir
nokta, `defaults` ile başlayan reaktif bir sağlayıcı listesi tutar.

**Sağlayıcı** `{ id, render(input, ctx), slot?, order?, when? }`'dir:

- `slot: "main"` (varsayılan) gövdeyi çizer. Yalnız bir ana sağlayıcı kullanılır: `when(input)`'u girdiyi kabul edenler
  arasında en yüksek `order` kazanır, eşitlikte en son kaydedilen kazanır; böylece sonradan gelen sağlayıcı varsayılanı
  kaldırmadan onun yerini alır.
- `slot: "action"` bir denetim ekler (Kopyala, Tam ekran, …): eşleşen tüm eylem sağlayıcıları `order`'a göre sıralı çizilir ve
  ana sağlayıcı onları `ctx.actions()` ile yerleştirir.
- `when(input)` sağlayıcıyı işleyebildiği girdilerle sınırlar (örneğin `input.lang === "tsx"`).
- `render(input, ctx)` çizilecek düğümü döndürür; `ctx.input` girdi, `ctx.actions()` araç çubuğu denetimleridir.

`point.provide(provider)` bir sağlayıcı kaydeder (aynı `id`'li varsa değiştirilir) ve onu kaldıran bir fonksiyon döndürür; bir
bileşen ya da etki içinde sahibiyle birlikte otomatik kaldırılır. `point.providers()` listeyi reaktif okur.

## Parametreler

- `id` — noktanın benzersiz adı (`"code-view"`).
- `opts.defaults` — her zaman bulunan sağlayıcılar; sonradan kaydedilenlere eşitlikte yenilir.

## Dönüş değeri

Bir `WidgetPoint<P>`: `{ id, provide(provider), providers() }`; `P` girdi türüdür.

## Örnek

```tsx
import { widgetPoint, Widget } from "march/ui";

interface Doc { name: string; text: string }

// the point, defined next to the component that draws it, with a plain default renderer
export const docView = widgetPoint<Doc>("doc-view", {
  defaults: [{ id: "plain", render: (d, ctx) => <div>{ctx.actions()}<pre>{d.text}</pre></div> }],
});

// anywhere else (an app, a feature): a better renderer for markdown files only…
docView.provide({
  id: "markdown",
  when: (d) => d.name.endsWith(".md"),
  render: (d, ctx) => <article class="markdown">{ctx.actions()}<h1>{d.name}</h1><p>{d.text}</p></article>,
});
// …and a toolbar action for every document
docView.provide({
  id: "copy",
  slot: "action",
  render: (d) => <button on:click={() => navigator.clipboard.writeText(d.text)}>Copy</button>,
});

export const DocPanel = (props: { doc: Doc }) => <Widget sources={[docView]} input={props.doc} />;
```

## Sık yapılan hatalar

- İki sağlayıcıya aynı `id`'yi vermek: ikincisi birincinin yerini alır.
- `when`'siz ve yüksek `order`'lı bir `main` sağlayıcı: her girdi için kazanır ve diğerlerini gizler.
- `render`'ın tek bir girdi için olduğunu unutmak: `input` değişince yeniden çağrılır; onu argümanlarının saf fonksiyonu
  tutun.
- `opts.defaults`'u ikinci çağrıya koyup uygulanmasını beklemek: ilk oluşturma belirler.
