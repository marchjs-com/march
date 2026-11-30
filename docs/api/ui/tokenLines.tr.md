`tokenLines(source, lang?)`, sonucu satırlara bölünmüş `tokenize`'dır: kaynağın her satırı için bir girdi içeren bir dizi; her
girdi o satırın `[tür, metin]` token'larının listesidir. `CodeView`'ın satır numaralarını çizmek, tek tek satırları
vurgulamak ve yalnız görünen satırları çizmek için kullandığı şeydir.

## Ne zaman kullanılır

- Satır numaralı, oluklu, satır başına vurgulu kod görünümü (hata satırı, diff'te eklenen satır): **tokenLines**.
- Uzun dosyanın sanallaştırılmış çizimi: bir kez token'laştırın, sonra yalnızca görünen satırları çizin.
- Satır mantığı olmayan tek akışlı kod: `tokenize`.
- Hazır bileşen: `CodeView`.

## Nasıl çalışır

Önce satır sonlarını normalleştirir (`\r\n` ve tek `\r`, `\n` olur), tüm metin üzerinde `tokenize(src, lang)` çalıştırır ve
sonra token'ları satır sonlarından böler. Önce **tüm** metni token'laştırmak önemlidir: çok satırlı yorum, şablon dizesi ya da
JSX öğesi kapsadığı her satırda rengini korur; satır satır token'laştırsaydınız bunu kaybederdiniz. Satır sonu içeren bir
token her birinde kesilir ve her parça türünü korur.

Sonuçta her zaman en az bir satır vardır: boş kaynak `[[]]` verir. Boş satır, boş token'lı bir satır değil boş dizi `[]`'dir;
yani girdi sayısı satır sayısına eşittir ve `i`'inci satır `result[i]`'dir. Sondaki satır sonu, `"a\n".split("\n")` gibi,
son bir boş satır oluşturur. Bir satırın metinlerini birleştirmek satırın satır sonu olmayan metnini verir.

## Parametreler

- `src` — kaynak metin; her türlü satır sonu.
- `lang` — `tokenize`'daki gibi dil adı (`"ts"`, `"tsx"`, `"css"`, `"json"`, `"sh"`, …); varsayılan `""` (düz).

## Dönüş değeri

`Token[][]`: her satır için bir `[tür, metin]` dizisi.

## Örnek

```tsx
import { tokenLines } from "march/ui";

// a code block with line numbers and one highlighted line
export function NumberedCode(props: { code: string; lang?: string; mark?: number }) {
  return <pre class="numbered">
    <For each={() => tokenLines(props.code, props.lang ?? "")}>
      {(line, i) => <div class={i() + 1 === props.mark ? "is-marked" : undefined}>
        <span class="ln">{i() + 1}</span>
        <For each={() => line()}>
          {(tok) => <span class={tok()[0] ? `m-tok-${tok()[0]}` : undefined}>{tok()[1]}</span>}
        </For>
      </div>}
    </For>
  </pre>;
}
```

## Sık yapılan hatalar

- Satır başına çağırmak (`code.split("\n").map(tokenLines)`): çok satırlı dize ve yorum durumunu kaybedersiniz; tüm metni
  verin.
- Satır sayısının boş olmayan girdilerin sayısı olduğunu sanmak: boş satırlar `[]` olarak vardır.
- Token'larda `\r` beklemek: satır sonları önce normalleştirilir; metinde olmaz.
