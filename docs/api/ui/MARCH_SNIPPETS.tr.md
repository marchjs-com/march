`MARCH_SNIPPETS`, March (TSX) için **yerleşik kod kalıpları listesidir**: bir kod parçasının tamamını yazan kısa sözcükler;
bileşen için `comp`, `<For>` listesi için `forj` gibi. `codeEditorPlugin`, kişi bir `.js .jsx .ts .tsx` dosyasında yazarken
bunları öneri listesinde sunar.

## Ne zaman kullanılır

- `codeEditorPlugin()` kullanıyor ve varsayılan seti istiyorsan: sabite dokunman gerekmez, `snippets` seçeneğinin
  varsayılanıdır.
- **Buna ek olarak** kendi setini istiyorsan: yay (`snippets: [...MARCH_SNIPPETS, benim]`).
- Yalnızca kendi kalıplarını ya da hiçbirini istiyorsan: kendi dizini ver ya da `[]`.

## Nasıl çalışır

`{ word, title, body }` biçiminde `CodeSnippet` nesnelerinden oluşan salt okunur bir dizidir:

- `word`: kalıbı görmek için kişinin yazdığı sözcük (en az iki harf);
- `title`: listede yanında görünen kısa ad;
- `body`: eklenen metin. `$0` imlecin konacağı yeri işaretler; satır sonları satırın girintisine göre yeniden girintilenir.

Bugünkü set: `comp` (bileşen), `acomp` (async bileşen), `gcomp` (generator bileşen, kademeli dolan liste), `sig` (bir `$`
sinyali), `computed`, `eff` (etki), `forj` (`<For>`), `ifj` (`<If>`), `tryj` (yükleniyor ve hata parçalı `<Try>`), `query`,
`onclick` (`on:click`) ve `imp` (bir `march/ui` import'u). `sig` ve `forj` içindeki `$` eklenen metnin parçasıdır
(`let $name`, `$items`), yer tutucu değildir; çünkü March sinyalleri `$` ile başlar.

Not: başlıklar İngilizce kaynak metindir ("Component", "Signal ($ variable)"...) ve Türkçe karşılıkları vardır; liste
bunları sayfa dilinde gösterir. Kendi eklediğin kalıbın `title`'ı yazdığın gibi görünür.

## Örnek

```tsx
import { AppUI, codeEditorPlugin, MARCH_SNIPPETS, type CodeSnippet } from "march/ui";

// Add a snippet of your own to the defaults: "card" writes a Card with a Heading.
const card: CodeSnippet = {
  word: "card",
  title: "Card with a heading",
  body: "<Card>\n  <Heading level={3}>$0</Heading>\n</Card>",
};

<AppUI panels={panels} plugins={[codeEditorPlugin({ snippets: [...MARCH_SNIPPETS, card] })]} />
```

## Sık yapılan hatalar

- İki harften kısa bir `word` tanımlamak: iki harf yazılana kadar kalıp sunulmaz.
- `$0`'ı unutmak: imleç eklenen metnin sonuna gider.
- `MARCH_SNIPPETS`'i değiştirmek (örneğin `push`): paylaşılan varsayılandır. Yeni bir dizi kur.
- Gövdeyi sekmelerle ya da sabit girintiyle yazmak: sonraki satırlara yalnızca satırın kendi girintisi eklenir.
