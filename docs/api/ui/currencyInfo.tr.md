`currencyInfo(locale, currency)` bir para biriminin bir dilde nasıl yazıldığını söyler: kısa simgesini, simgenin sayının
önüne mi arkasına mı geldiğini ve para biriminin kaç küçük birim basamağı (ondalığı) olduğunu. MoneyInput simgesini
yerleştirmek ve ondalıklarını seçmek için bunu kullanır; kendi para arayüzün (toplam satırı, özel bir fiyat alanı, tablo
sütunu) aynı kuralları izlesin diye dışa aktarılmıştır.

## Ne zaman kullanılır

- MoneyInput'un yanında duran ve onunla uyuşması gereken bir şey kuruyorsun: toplamın önünde "$", özette doğru sayıda
  ondalık.
- Yuvarlamadan önce bir para biriminin küçük birim basamaklarını bilmen gerekiyor (`JPY` 0, `EUR` 2, `KWD` 3).
- Bir tutarı yalnızca *göstermek* için `money` borusunu (`{$total | money("EUR")}`) ya da `Intl.NumberFormat`'ı kullan;
  sayının tamamını senin için biçimlerler.

## Nasıl çalışır

`1` sayısını `Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" })` ile
biçimler, para birimi parçasını ve tam sayı parçasını bulur, `maximumFractionDigits`'i çözülmüş seçeneklerden okur.
"Dar" en kısa simge demektir: `US$` değil `$`, `TRY` değil `₺`. Intl hata fırlatırsa (`"EURO"` gibi bozuk bir kod),
simge olarak kodun kendisini, sayıdan sonra ve 2 basamakla döndürür. Hiçbir şey önbelleğe alınmaz; sık bir döngünün
içinde değil, hesaplanan bir değerde çağır.

## Parametreler

- `loc` — bir BCP 47 dil kodu (`"en"`, `"de-DE"`, `"tr"`) ya da çalışma ortamının varsayılanı için `undefined`.
- `currency` — bir ISO 4217 kodu (`"USD"`, `"EUR"`, `"TRY"`, `"JPY"`).

## Dönüş değeri

`{ symbol, prefix, digits }`:

- `symbol` — dar simge (`"$"`, `"€"`, `"₺"`); simge yoksa kodun kendisi.
- `prefix` — o dilde simge sayının önündeyse `true` (`$12.50`), arkasındaysa `false` (`12,50 €`).
- `digits` — para biriminin küçük birim basamakları (`2`; JPY için `0`, KWD için `3`).

## Örnek

```tsx
import { currencyInfo } from "march/ui";
import { locale } from "march";

function Total(props: { amount: number; currency: string }) {
  // symbol side and decimals follow the app locale and the currency
  const info = () => currencyInfo(locale(), props.currency);
  const number = () => props.amount.toLocaleString(locale(), { minimumFractionDigits: info().digits, maximumFractionDigits: info().digits });
  return <strong>{info().prefix ? `${info().symbol}${number()}` : `${number()} ${info().symbol}`}</strong>;
}
```

## Sık yapılan hatalar

- Tam gösterim metnini beklemek: yalnızca parçaları döndürür; ayırıcılar `Intl.NumberFormat`'tan ya da `money`
  borusundan gelir.
- Her yerde 2 ondalık varsaymak: her zaman `digits`'i oku; yoksa yen tutarlarına olmayan ondalıklar eklenir.
