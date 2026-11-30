`CountRoll`, değiştiğinde kilometre sayacı gibi yuvarlanan bir sayı gösterir: 1.299'dan 1.300'e çıkan beğeni sayısı,
takipçi sayısı, okunmamış mesajlar. Yalnızca gerçekten değişen rakamlar hareket eder; değer büyüyünce yukarı, küçülünce
aşağı. Böylece göz, sayının tamamı titremeden değişikliği yakalar. Varsayılan olarak sayı etkin dilin kısa biçimiyle
yazılır (Türkçede `12 B`, `1,2 Mn`; İngilizcede `12K`, `1.2M`) ve ekran okuyucular her zaman tam sayıyı bir kez alır.

## Ne zaman kullanılır

- Kullanıcı bakarken değişen bir sayı (beğeni, yorum, takipçi, oy): **CountRoll**.
- Sayısıyla birlikte beğeni kalbi: içinde zaten bir CountRoll olan **LikeButton**.
- Tanıtım sayfasında büyük, hareketli bir istatistik: tanıtım **Counter**'ı (`mode="roll"` CountRoll ile çizer).
- Tabloda ya da cümlede öylece duran bir sayı: bir pipe'lı düz metin (`{n | number}`) ya da `formatCount(n)`.

## Nasıl çalışır

`CountRoll` bir kez çalışır ve iki çocuklu bir `<span class="m-roll">` döndürür: görünen rakam kutusu (`aria-hidden`)
ve ekran okuyucular için görünmeyen bir kopya. Bir etki; `value`, `format`, `hideZero` ve etkin dili izler:

- İlk çizimde ya da element belgede değilken rakamlar hareketsiz çizilir.
- Değer değişince eski ve yeni metin rakam rakam karşılaştırılır; yalnızca farklı olanlar `duration` ms boyunca,
  komşular arasında `stagger` ms gecikmeyle, hareket motorunda yuvarlanır (genel hız ve "tümünü durdur" geçerlidir).
- `roll={false}` verilince ya da kullanıcı azaltılmış hareket tercih ediyorsa yeni rakamlar eskilerin yerine hemen
  geçer.
- Yalnızca biçim ya da dil değişirse (değer aynıysa) sayı yuvarlanmadan yeni biçimiyle yeniden çizilir.
- Rakamlar eşit genişlikli (tabular) yazılır; yuvarlanan sayı yanındaki metni itmez.

## Prop'lar

- `value` (zorunlu) — sayı; düz değer ya da erişimci / sinyal. `null` / `undefined` hiçbir şey göstermez (`0` değil), ekran okuyucu
  metnini boş bırakır.
- `format` — `"compact"` (varsayılan): 1.000'den itibaren kısa; `"full"`: tüm rakamlar, gruplu (`1.234`); ya da kendi
  Intl biçimin için `{ format?: Intl.NumberFormatOptions; decimals?: number }` nesnesi, örneğin
  `{ format: { notation: "compact", maximumFractionDigits: 1 } }`. 1.000'in altında compact ve full aynı görünür.
- `hideZero` — `true` ise 0'da hiçbir şey göstermez (bir ikonun yanındaki boş sayaç).
- `formatter` — kendi görünen metnin için `(n) => string` (`"1,2 B beğeni"`); `format`'tan önce gelir.
- `spoken` — ekran okuyucu metni için `(n) => string`; varsayılan tam, gruplu sayıdır.
- `roll` — `false` rakamları yuvarlamak yerine hemen değiştirir. Erişimci alabilir.
- `duration` — yuvarlanma süresi (ms). Varsayılan `320`.
- `stagger` — komşu rakamlar arasındaki gecikme (ms). Varsayılan `24`.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { CountRoll, Button } from "march/ui";

function VoteBox(props: { initial: number; vote: () => Promise<number> }) {
  let $votes = props.initial;
  const up = async () => {
    $votes = $votes + 1;            // optimistic: the digit rolls up at once
    $votes = await props.vote();    // the server's number (rolls again only if it differs)
  };
  return <div class="vote">
    <Button on:click={up}>Vote</Button>
    <CountRoll value={$votes} format="full" spoken={(n) => `${n} votes`} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Hareket eden rakamlar `aria-hidden`'dır; gizli bir metin tam sayıyı (ya da senin `spoken` metnini) tutar. Böylece ekran
okuyucu "1,2 B" yerine "1.234" okur ve rakamların yuvarlandığını hiç duymaz. CountRoll odak almaz, klavye davranışı
yoktur. Canlı bölge (live region) de değildir: değişikliğin kendisinin duyurulması gerekiyorsa onu sen duyur (bir
bildirim ya da durum satırı). `aria-label`'ı olmayan bir düğmenin içinde gizli metin düğmenin adının parçası olur.

## Sık yapılan hatalar

- `value={$count.peek()}` ya da bir kez okunmuş sayı vermek: sayaç hiç değişmez. Sinyali ver (`value={$count}`).
- `formatter`'ın ekran okuyucunun duyduğunu değiştirmesini beklemek: yalnızca görünen metni değiştirir; bunun için
  `spoken` kullan.
- Saniyede birçok kez değişen bir değer için kullanmak (zamanlayıcı, ilerleme yüzdesi): her değişiklik bir yuvarlanma
  başlatır. Düz metin ya da `roll={false}` kullan.
- Başka adı olmayan bir düğmenin içinde `hideZero`'lu sayaç kullanmak: 0'da düğmenin hiç adı kalmaz.
