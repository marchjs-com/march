`hrefOf(to)` bir rota yolunu, `<Link>`'in yazdığı biçimde `href` özniteliğine girecek metne çevirir. History kipinde sonuç
geçerli adrese göre göreli olur (`"../flow"`); böylece bağlantı her taban yolda doğrudur, yeni sekmede açılınca ya da
kopyalanınca da çalışır. Hash kipinde `"#/flow"` olur.

## Ne zaman kullanılır

- Yönlendiricinin bağlantıları gibi davranması gereken kendi `<a>`'nı çizerken (bağlam menüsünde "bağlantıyı kopyala",
  özel kart, dışa aktarma): `<a href={hrefOf("/flow")}>`.
- Sıradan gezinme: `<Link>` kullan; o `hrefOf`'u kendisi çağırır ve tıklamayı da yönetir.

## Nasıl çalışır

- Rota olmayan her şey olduğu gibi döner: `#fragment`, şemalı adres (`https:`, `mailto:`) ya da `//host` adresi.
- Yönlendirici yokken ya da hash kipinde (bellek geçmişi ve file:// yedeği dahil): `"#" + to`.
- History kipinde yönlendiricinin `base`'i `to`'nun önüne konur, sonra yol geçerli sayfanın klasörüne göre göreli yapılır:
  ortak baştaki klasörler düşer, kalanlar için `../` ile yukarı çıkılır; hiçbir şey kalmazsa `./`. `?query` ve `#hash`
  yazıldığı gibi korunur. `/app/motion/svg` sayfasında, taban `/app` iken `hrefOf("/flow")` `"../flow"` olur.
- Yanıt yalnızca geçerli klasöre ve hedefe bağlıdır; klasör değişene dek önbellekte durur. `<Link>` her rota
  değişiminde yeniden sorar, çünkü klasör değişmiş olabilir.

## Örnek

```tsx
import { hrefOf } from "march/router";

function ShareRow(props: { id: number }) {
  // the same href a <Link> would write; right under any base, also in a new tab
  const href = hrefOf(`/posts/${props.id}`);
  return <a href={href} target="_blank">Open in a new tab</a>;
}
```

## Sık yapılan hatalar

- İstemci tarafı tıklama için kullanmak: düz `<a href={hrefOf(...)}>` sayfayı yeniden yükler. Yenilemesiz gezinme için
  `<Link>` kullan.
- Sonucu saklamak: sayfanın şimdiki yerine göre göreli olduğundan yalnızca o sayfanın klasöründe doğrudur.
