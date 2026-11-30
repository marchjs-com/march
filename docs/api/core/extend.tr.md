`extend`, mevcut bileşenlere tek bir yerden, sarmalayıcı bileşen yazmadan **yeni prop ve yeni davranış** kazandırır. Bir
hedef (`Button`, bileşen listesi ya da her bileşen için `"*"`) için eklenti kaydedersin; o andan sonra hedefin her
örneği onu alır.

## Ne zaman kullanılır

- Birçok bileşenin kabul etmesi gereken bir prop: `track`, `testId`, bir ipucu, bir yetki bayrağı.
  `extend("*", ext)` ya da `extend([Button, Link], ext)` kullan.
- Her örnek çizildikten sonra çalışması gereken kod (dinleyici bağlamak, boyut gözlemek, bir kayda eklemek):
  eklentinin `setup`'ı.
- Adı belli tek bir bileşenin aldığını ya da yaptığını değiştirmek (varsayılan prop, sarılmış `onClick`, değiştirilmiş
  çıktı) için `intercept` kullan: `extend("*", …)` yalnız prop ve `setup` ekleyebilir; eklentide `render`, `on` ya da
  props fonksiyonu varsa hata fırlatır.
- Sayfanın yalnız bir bölümü: o bölümü `<Extensions use={[ext]}>` ile sar. Tek bir örneğin dışarıda kalması:
  `m:extend={false}`.

## Nasıl çalışır

`extend(target, ext)`, `defineExtension` ile üretilmiş bir eklentiyi ya da düz bir tanım nesnesini (eklentiye çevrilir)
alır ve bir kayıt defterine ekler. İlk kayıt küçük bir boru hattını açar; o ana kadar bileşenler eskisi gibi
oluşturulur, yani eklenti kullanmayan uygulama hiçbir maliyet ödemez.

Bundan sonra `h()` ya da JSX ile oluşturulan her bileşen için boru hattı hedefi uyan kayıtları seçer ve `order`'a göre
çalıştırır (küçük olan daha dışta). Prop tanımlayan bir `"*"` eklentisi yalnız o prop'lardan birinin verildiği
örneklerde çalışır; yani `extend("*", track)` her bileşene dokunmaz.

**Hedef** şunlardan biridir:

- bir bileşen (`Button`) ya da liste (`[Button, Link]`);
- `"*"`, her bileşen (yalnız prop ve `setup` ekler);
- `{ test: (component, info, path) => boolean }`, bir fonksiyonla karar verilir (`info.name` bileşenin adıdır);
- `inside(Card, Badge)` ya da `partOf(Button, Spinner)` ile kurulan yol; bileşeni yalnız durduğu yerde eşler.

Dönüş değeri bir **kaldırıcıdır**: çağırınca eklenti kayıttan çıkar (yeni örnekler onu almaz; var olanlar sahip
olduklarını korur). Bir bileşenin ya da etkinin içinde kaydedip kaldırıcıyı çağırmazsan eklenti sayfa ömrü boyunca
kayıtlı kalır; bu yüzden başlangıçta kaydet ya da `onCleanup` içinde kaldır.

## Parametreler

- `target` — eklentinin uygulanacağı şey (yukarıda).
- `ext` — `Extension` (`defineExtension`'dan) ya da en az `name` içeren bir tanım nesnesi.

## Dönüş değeri

Kaydı kaldıran `() => void`. İki kez çağırmak zararsızdır.

## Örnek

```tsx
import { extend } from "march";
import { Button, Link } from "march/ui";

// every Button and Link accepts `testId`, written to data-testid on the root element
const remove = extend([Button, Link], {
  name: "test-id",
  props: { testId: { type: "string", doc: "Value for data-testid." } },
  setup({ props, roots }) {
    // roots() are the instance's real elements; props is read live
    roots().forEach((el) => el.setAttribute("data-testid", String(props.testId)));
  },
});

<Button testId="save">Save</Button>;

// in a test or on hot reload
remove();
```

## Sık yapılan hatalar

- `extend("*", …)` ile `on` ya da `render` kullanmak `TypeError` fırlatır: bunlar için `intercept(Bileşen, …)` kullan.
- `setup` içinde `props.testId`'yi bir kez okuyup sonraki değişiklikleri beklemek: prop'lar canlıdır ama yukarıdaki
  `setAttribute` bir kez çalışır. Değerin izlenmesi gerekiyorsa `setup` içinde bir `effect` kullan.
- Bir bileşen oluşturulduktan sonra kaydedilen eklenti onu değiştirmez; başlangıçta kaydet.
