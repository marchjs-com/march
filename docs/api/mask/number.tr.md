`number(options?)`, sayılar için bir maske kurar: binlik ayraç, ondalık, işaret, ön ek ya da son ek (`₺`, `%`, `kg`) ve
sınırlar. Kişi `1234,5` yazar; Türkçede `₺1.234,5`, İngilizcede `$1,234.5` görür. Ham değer noktalı düz sayı metni
(`"1234.5"`) kalır ve bağlanan değer gerçek bir `Number` olabilir. Ayraçlar dilden gelir, bu yüzden tek maske her dile
yeter.

## Ne zaman kullanılır

- Tutar, adet, yüzde, her sayısal alan: **number**.
- Sabit rakam düzeni (telefon, kimlik): `pattern`.
- Hazır seçenekli para birimi: `march/mask/presets` içindeki `money()` bunun üzerine kuruludur.

## Parametreler

- `decimals` — izin verilen ondalık basamak. Varsayılan `0`; 0 iken ondalık tuşu reddedilir.
- `fixed` — alandan çıkınca ondalıkları sıfırla doldurur (`12` → `12,00`). `minDecimals` — en az bu kadar basamağa
  tamamlar.
- `thousands` — rakamları gruplar. Varsayılan `true`.
- `negative` — eksiye izin verir: `-` yazmak imleç neredeyse işareti değiştirir; `+` kaldırır. Varsayılan `false`.
- `prefix`, `suffix` — sayının çevresindeki metin (`"₺"`, `" %"`). İlk rakam yazılınca görünür.
- `min`, `max` — sınırlar. `max` yazarken uygulanır (aşacak rakam reddedilir); `min` alandan çıkınca uygulanır (değer ona
  yükseltilir); `check` `≥ min` / `≤ max` bildirir.
- `locale` — ayraçların dili (varsayılan: uygulama dili). `decimal`, `group` — ayracı zorlar.
- `hint`, `autocomplete`, `name` — üst veri. `inputmode` ondalık varsa `"decimal"`, yoksa `"numeric"`'tir.

## Nasıl çalışır

Bir kez yazılan `,` ya da `.` ondalık ayraç olur; ikinci basış onun arkasına atlar. Yapıştırılan metin akıllıca okunur:
ikisi de varsa sonuncusu ondalıktır; `1.234,50` ve `1,234.50` ikisi de `1234.5` verir. Tek tür ayraç varsa, dilin
ondalık ayracıysa ya da arkasında tam üç rakam yoksa ondalık sayılır. Yapıştırılan ya da saklanan metindeki fazla ondalıklar yuvarlanır, yazılanlar reddedilir. Ayrıştırılmış değer:
`Number`, boşsa `null`.

## Örnek

```tsx
import { number } from "march/mask";
import { TextInput } from "march/ui";

function PriceField() {
  let $price: number | null = null;
  return <TextInput
    aria-label="Price"
    bind:value={$price}
    mask={number({ decimals: 2, fixed: true, prefix: "₺", min: 0, max: 100000 })}
    maskValue="parsed"                 // $price is 1234.5, not "₺1.234,50"
  />;
}
```

## Sık yapılan hatalar

- `negative: true` vermeyip `-`'nin neden çalışmadığını merak etmek.
- Görünen metni (`maskValue="masked"`) bağlayıp onunla hesap yapmak: `parsed` bağlayın.
- `min` 10 iken `5` yazmanın engelleneceğini sanmak: değer alandan çıkınca düzeltilir.
