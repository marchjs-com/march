`tokenize(source, lang?)`, March'ın minik sözdizimi renklendiricisidir: bir kaynak kod parçasını `[tür, metin]` çiftleri
listesine böler ("bu sözcük anahtar kelime", "bu parça dize") ve bir görüntüleyici her parçayı boyayabilir. `CodeView`,
`CodeEditor` ve terminalin içindeki motordur; kendi renkli çıktısını çizen kod için dışa açılmıştır.

## Ne zaman kullanılır

- Kodu kendi bileşeninizde gösteriyorsunuz (diff görünümü, log satırı, özel editör) ve renk istiyorsunuz: `tokenize`
  çağırın ve her token için bir öğe kurun.
- Sadece renkli bir blok istiyorsanız: bunu sizin yerinize yapan, satır numaralı ve kopyalamalı `CodeView`.
- Token'ları satır satır bölmek gerekiyor (satır numarası vermek, değişen satırı vurgulamak): `tokenLines`.
- Gerçek bir ayrıştırıcı gerekiyor (türler, kapsamlar, hatalar): bu tek geçişli bir renklendirmedir, ayrıştırıcı değildir.

## Nasıl çalışır

Metin üzerinde tek geçiş; bağımlılık yok, HTML çıktısı yok. `lang` (büyük-küçük harf duyarsız) kuralları seçer:

- `js`, `ts`, `jsx`, `tsx`, `mjs`, `javascript`, `typescript` — anahtar kelimeler, değişmezler, dizeler ve şablon dizeleri
  (içindeki `${…}` kod olarak boyanır), sayılar, yorumlar, fonksiyon çağrıları, tür gibi görünen adlar ve noktadan sonraki
  üyeler;
- `jsx` / `tsx` ayrıca etiketleri, öznitelikleri (`on:click`, `bind:value`, `aria-label`), etiketler arası metni ve `{…}`
  ifadelerini anlar;
- `css`, `html` / `xml` / `svg`, `json` (anahtarlar değerlerden ayırt edilir), `sh` / `bash` / `shell` / `console` (`#`
  yorumları).

Başka her dil (ya da hiçbiri) tek bir düz token verir, `["", src]`; bilinmeyen metin olduğu gibi gösterilir. Her token'ın türü
`""` (düz), `com`, `str`, `num`, `kw`, `lit`, `tag`, `attr`, `fn`, `punct`, `type`, `prop`'tan biridir; görüntüleyici türü
`m-tok-<tür>` CSS sınıfına eşler ve renkleri tema belirler. Komşu aynı türdeki token'lar birleştirilir ve tüm token
metinlerinin birleşimi girdiyle tıpatıp aynıdır; hiçbir şey kaybolmaz ya da yer değiştirmez.

Renklendirici hoşgörülüdür: kapanmamış dize ya da yorum metnin sonuna kadar boyanır ve bozuk kodda hiç hata fırlatmaz;
birinin yazdığı sırada istediğiniz de budur.

## Parametreler

- `src` — kaynak metin (eksik ya da geçersiz olabilir).
- `lang` — yukarıdaki dil adı; varsayılan `""` (düz).

## Dönüş değeri

`Token[]`; `Token`, `[kind: TokenKind, text: string]`'dir.

## Örnek

```tsx
import { tokenize } from "march/ui";

// draw a one-line snippet with coloured spans; text nodes only, never innerHTML
export function Snippet(props: { code: string; lang: string }) {
  return <code class="snippet">
    <For each={() => tokenize(props.code, props.lang)}>
      {(tok) => <span class={tok()[0] ? `m-tok-${tok()[0]}` : undefined}>{tok()[1]}</span>}
    </For>
  </code>;
}

// tokenize("const n = 42", "ts") gives roughly
// [["kw","const"], [""," n "], ["punct","="], [""," "], ["num","42"]]
```

## Sık yapılan hatalar

- Token metnini `innerHTML`'e koymak: metin olarak yazın (`{tok()[1]}`); token'lar düz metindir, kaçışlı HTML değildir.
- Farklı tanımlayıcılar için farklı renkler beklemek: yalnız yukarıdaki türler vardır; renkleri tema verir.
- Dev bir dosyayı her tuşta renklendirmek: değişimde bir kez `tokenize` edin; sanallaştırılmış görünümler için `tokenLines`
  ile bölün.
- `lang="javascript "` ya da dosya adı vermek: yalın dil adını verin (`"ts"`).
