`setMeta({ title, description })`, sayfanın başlığını (`document.title`: tarayıcı sekmesi ve geçmiş metni) ve
`<meta name="description">` etiketini yalın DOM çağrılarıyla ayarlar. `march/seo`'nun tam head yönetimine ihtiyaç
duymadığında sayfayı adlandırmanın küçük, bağımlılıksız yoludur.

## Ne zaman kullanılır

- Başlığı yeni yüklediği veriye bağlı olan sayfa (`setMeta({ title: user.name })`).
- Rota başına sabit başlık ya da açıklama: rotaya `title` ver (ya da sayfada `title` / `meta.description` dışa aktar);
  yönlendirici her gezinmede `setMeta`'yı senin yerine çağırır.
- Open Graph, canonical bağlantılar, JSON-LD, rota başına `<link>` etiketleri: `march/seo` (`installSeo`, `useHead`).

## Nasıl çalışır

Tek seferlik bir yazımdır, reaktif değildir: değer değişince yeniden çağır (bir sinyali izliyorsa etki içinde).

- `title` — yalnızca boş olmayan bir string ise `document.title`'a yazılır. Vermemek ya da `""` başlığı korur.
- `description` — verilmişse (`""` bile olsa) `<head>` içinde `<meta name="description">` öğesi bulunur ya da
  oluşturulur ve `content` değeri ayarlanır. Verilmezse dokunulmaz.
- Tarayıcı dışında (`document` yoksa) hiçbir şey yapmaz.

Yönlendirici de her gezinmeden sonra rotanın çözülmüş başlığı ve (string ise) `meta.description` değeriyle bunu çağırır;
ancak kendi adresi olan yönlendiriciler (`memoryHistory`) için çağırmaz.

## Parametreler

- `title` — yeni belge başlığı.
- `description` — yeni meta açıklaması.

## Örnek

```tsx
import { effect } from "march";
import { setMeta } from "march/router";

export default function Product(props: { params: { id: string } }) {
  let $name = "";
  // load the product, then keep the tab title in step with it
  fetch(`/api/products/${props.params.id}`).then((r) => r.json()).then((p) => { $name = p.name; });
  effect(() => { if ($name) setMeta({ title: `${$name} | Shop`, description: `Details of ${$name}` }); });
  return <h1>{$name}</h1>;
}
```

## Sık yapılan hatalar

- Sinyalleri kendiliğinden izlemesini beklemek: etki içinde çağır.
- Başlığı `""` ile silmeye çalışmak: yok sayılır; gerçek bir başlık ver.
- Sosyal kartlar ya da canonical adresler için kullanmak: bunlar `march/seo` ister.
