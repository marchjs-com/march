`pipe(name, fn)`, JSX'in `|` işleciyle çağırabileceği bir **biçimleme fonksiyonu** kaydeder. `pipe("initials", (name) => …)`
dedikten sonra herhangi bir `.jsx` dosyasında `{user.name | initials}` yazabilirsin. March hazır pipe'larla gelir (`date`,
`money`, `percent`, `bytes`, `relative`, `upper`…); `pipe` kendi pipe'ını eklemenin ya da birini değiştirmenin yoludur.

## Ne zaman kullanılır

- Çok şablonda kullandığın bir gösterim biçimi: şirketinin özel yazdığı para birimi, durum etiketi, kısa kimlik,
  baş harfler.
- Yerleşik bir pipe'ın davranışını uygulama genelinde değiştirmek (aynı adı yeniden kaydet).
- Kodda bir kez biçimlemek için: doğrudan bir fonksiyon çağır.
- Pipe bir değeri **göstermek** içindir. Veriyi süzmek ya da sıralamak için kullanma; sonucu metin içindir.

## Nasıl çalışır

Derleyici `{value | name(arg1, arg2)}` ifadesini canlı bağlamanın içinde `applyPipe("name", value, arg1, arg2)` çağrısına
çevirir. Çalışma anında `applyPipe`, `name` altında kaydettiğin fonksiyonu bulur ve `(value, ...args)` ile çağırır.
Çağrı bağlamanın içinde olduğundan pipe'ın okuduğu her tepkisel şey izlenir: yerleşik pipe'lar `locale` sinyalini okur,
bu yüzden `{price | money("EUR")}` `setLocale` çalışınca yeniden biçimlenir; kendi pipe'ın da `locale()` okuyarak aynısını
yapabilir.

- Ad `/^[a-zA-Z_]\w*$/` ile eşleşmelidir (harf, rakam ve `_`; rakamla başlamaz); aksi hâlde hata fırlatır.
- Var olan adı yeniden kaydetmek onu **değiştirir**. Kayıt sayfaya geneldir; bu yüzden onu kullanan ilk çizimden önce,
  açılışta kaydet.
- Bilinmeyen ad, bağlama ilk çalıştığında `March: unknown pipe "name"` hatası verir.
- Pipe herhangi bir değer döndürebilir (metin, sayı, hatta düğüm). Yerleşik metin pipe'ları string döndürür.

## Parametreler

- `name` (`string`): JSX'te `|`'dan sonraki sözcük.
- `fn` (`(value, ...args) => unknown`): soldaki değeri ve parantezdeki argümanları alır. `{x | pipe}` ve `{x | pipe(2)}`
  ikisi de çalışsın diye her argümana varsayılan ver.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { pipe, locale } from "march";

// {name | initials}  ->  "AL" for "Ada Lovelace"
pipe("initials", (v: unknown) =>
  String(v ?? "").split(/\s+/).filter(Boolean).map((w) => w[0]!.toLocaleUpperCase(locale())).join(""));

// {score | stars(5)}  ->  "★★★☆☆" for 3
pipe("stars", (v: unknown, max = 5) => "★".repeat(Number(v)) + "☆".repeat(max - Number(v)));

function Row(props: { user: { name: string; score: number } }) {
  return <li>
    <span class="avatar">{props.user.name | initials}</span>
    {props.user.name} <small>{props.user.score | stars(5)}</small>
  </li>;
}
```

## Sık yapılan hatalar

- İlk çizimden sonra kaydetmek: önceki bağlamalar zaten "unknown pipe" hatası verdi.
- Pipe'a yan etki koymak: girdileri değiştikçe yeniden çalışır.
- Pipe'ın derleyicisiz `.ts` dosyalarında çalışmasını beklemek: JSX dışında fonksiyonu ya da `applyPipe("name", value)`'yu çağır.
- Pipe içinde sinyalleri `.peek()` ile okumak: çıktı onları izlemez.
