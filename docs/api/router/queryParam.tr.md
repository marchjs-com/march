`queryParam(name, fallback?)`, adres satırındaki sorgu dizesinin (`?tab=billing`) tek bir parametresini küçük bir
reaktif fonksiyon olarak verir. Değeri okumak için çağırırsın, değiştirmek için `.set(...)` kullanırsın. Değer URL'de
yaşadığı için sayfa yenilenince kaybolmaz, yer imine eklenip paylaşılabilir ve tarayıcının geri düğmesiyle uyumlu
çalışır; sıradan bir sinyal bunların hiçbirini yapamaz.

## Ne zaman kullanılır

- Adresin parçası olması gereken durum: seçili sekme, arama metni, sıralama, sayfa numarası, filtre.
- Birden çok parametreyi birlikte değiştirmek ya da dizi değerler (`?tag=a&tag=b`): `march/router`'dan `query()` ve
  `setQuery()` kullan.
- Yalnızca o ekrana ait, kimsenin linklemeyeceği durum (açık menü, taslak): normal sinyal (`let $x`).

## Nasıl çalışır

`queryParam`, yönlendiricinin reaktif `query()` değerini okur; yani JSX, `computed` ya da etki içinde çağıran her şey
yalnızca o parametre değiştiğinde yeniden çalışır. Kendi başına durum tutmaz: tek doğru kaynak URL'dir.

- Okuma bir string döndürür. Anahtar yoksa `fallback` (varsayılan `""`) döner. Anahtar tekrarlanmışsa
  (`?x=1&x=2`) ilk değer döner.
- `.set(değer)`, `setQuery({ [name]: değer })` çağırır: sorgu dizesine birleştirir, diğer parametrelere ve yola dokunmaz
  ve geçerli geçmiş kaydını **değiştirir** (geri düğmesinde yeni durak oluşmaz). `null` ya da `""` anahtarı siler.
  Gezinme bitince çözülen bir promise döndürür.
- Varsayılan değer kendiliğinden URL'ye yazılmaz: sen `.set` çağırmadıkça adres temiz kalır.

## Parametreler

- `name` — sorgu anahtarı, örneğin `"tab"`.
- `fallback` — anahtar yokken okunacak değer. Varsayılan `""`.

## Dönüş değeri

`() => string` fonksiyonu; ek olarak `set(v: string | null): Promise<void>` metodu vardır.

## Örnek

```tsx
import { queryParam } from "march/router";

export default function Billing() {
  // /billing?tab=invoices  → "invoices"; no ?tab → "plan"
  const tab = queryParam("tab", "plan");
  return (
    <div>
      <button on:click={() => tab.set("invoices")}>Invoices</button>
      <button on:click={() => tab.set(null)}>Reset</button>
      <p>Current tab: {tab()}</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Sayı beklemek: değer her zaman string'dir. Kendin çevir (`Number(page())`) ve fallback'i string ver.
- Her değişiklikte geri düğmesinde bir adım beklemek: `.set` geçmişi değiştirir. Her değişiklikte adım istiyorsan
  `setQuery({ tab: "x" }, { replace: false })` kullan.
- `createRouter()` çağrılmadan kullanmak: önce yönlendirici oluşturulmalı.
- `tab()` değerini JSX ya da etki dışında bir kez okuyup güncellenmesini beklemek: değeri izlenen yerde oku.
