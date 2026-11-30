`snippetRows(word, pad, list?)`, bir kod kalıpları listesini, kod düzenleyicinin yazılan sözcük için gösterdiği **öneri
satırlarına** çevirir. `codeEditorPlugin` bunu her tamamlamada çağırır; sen yalnızca `CodeEditor` için kendi tamamlama
kaynağını yazıyorsan çağırırsın.

## Ne zaman kullanılır

- Bir `CodeEditor` için özel bir `complete` fonksiyonu yazıyor ve satırlar arasında March'ın (ya da kendi) kalıplarını
  istiyorsan.
- `codeEditorPlugin` içindeysen: hiç çağırmazsın; onun yerine `snippets`'i seçenek olarak ver.

## Nasıl çalışır

İmlecin önündeki sözcüğü alır ve `word`'ü onunla **başlayan** kalıpları tutar (yazılan kısım büyük/küçük harf duyarsız).
İki karakterden az yazılmışsa boş liste döner; böylece tek harf listeyi doldurmaz. Her eşleşme için bir `CodeSuggestion`
kurar:

- `label`: kalıbın sözcüğü; `hint`: başlığı (March'ın kendi kalıplarında çevrilmiş, seninkilerde yazdığın gibi); `group`: "Kalıplar" (çevrilmiş); `source`: `"march"`;
- `insert`: `$0`'ın çıkarıldığı ve her yeni satırdan sonra `pad` eklenen gövde; böylece kalıp, yazıldığı satırın girintisini
  korur;
- `back`: imlecin eklenen metnin sonundan kaç karakter geri gideceği; böylece `$0`'ın olduğu yere iner (gövdede `$0` yoksa 0);
- `doc`: metni eklenecek gövde olan bir tanım kartı.

## Parametreler

- `word` (`string`): imlecin önünde yazılan (harf, rakam, `$`).
- `pad` (`string`): mevcut satırın baştaki boşluğu.
- `list` (`readonly CodeSnippet[]`, varsayılan `MARCH_SNIPPETS`): aranacak kalıplar.

## Dönüş değeri

`CodeSuggestion[]`: eşleşen satırlar (boş olabilir).

## Örnek

```tsx
import { CodeEditor, snippetRows, MARCH_SNIPPETS } from "march/ui";

// A CodeEditor whose suggestions are only March's snippets.
function SnippetEditor() {
  let $code = "";
  return <CodeEditor lang="tsx" bind:value={$code} multiline
    complete={(c) => {
      const word = /[\w$]*$/.exec(c.before)?.[0] ?? "";
      const pad = /^[ \t]*/.exec(c.before.slice(c.before.lastIndexOf("\n") + 1))?.[0] ?? "";
      const items = snippetRows(word, pad, MARCH_SNIPPETS);
      return items.length ? { from: c.caret - word.length, to: c.caret, items } : null;
    }} />;
}
```

## Sık yapılan hatalar

- `word` olarak tüm satırı vermek: yalnızca imlecin önündeki son sözcük kastedilir.
- `pad` olarak imlecin önündeki tüm metni vermek: yalnızca baştaki boşlukları ve sekmeleri ver; yoksa kalıbın ikinci
  satırı fazla girintilenir.
- Tek harfli sözcükle çağırıp sonuç beklemek: en az iki karakter gerekir.
