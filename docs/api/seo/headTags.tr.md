`headTags()` March'ın `<head>`'e en son yazdığı etiketleri döndürür. Reaktiftir: bir etki ya da bağlama içinde oku,
birleşmiş head değiştikçe güncellenir. Head'i gösteren araçlar içindir: arama sonucu önizlemesi, geliştirici
katmanında bir "SEO paneli", bir rotanın ne ürettiğini denetleyen test.

## Ne zaman kullanılır

- DOM'u okumadan geçerli head'i göstermek ya da test etmek.
- Head'i değiştirmek için bunu değil `useHead`'i ya da rotanın `head`'ini kullan.

## Nasıl çalışır

`installSeo` ve `useHead`, varsayılanları, rotanın head'ini ve bileşenlerin head'lerini birleştirip sonucu `applyHead` ile
yazan tek bir etki çalıştırır. Her yazımdan sonra aynı liste bir sinyalde saklanır ve `headTags()` o sinyali okur.
Yani son birleştirmenin etiketlerini tutar: başlık, meta, link ve JSON-LD script'leri. `installSeo` seçeneklerinde
`jsonLd: false` varsa script etiketleri saklanmadan önce süzülür, burada da görünmez. Hiç `installSeo` / `useHead`
çağrısı yapılmadan boş dizidir.

## Parametreler

Yok.

## Dönüş değeri

Bir `Tag[]` (`resolveHead`'in döndürdüğü biçim). Bir anlık görüntüdür: dizi yerinde değişmez, yenisiyle değiştirilir.

## Örnek

```tsx
import { headTags, useHead } from "march/seo";
import { For } from "march";

function HeadPreview() {
  useHead({ title: "Pricing", description: "Plans and prices." });
  return (
    <ul>
      {/* The list follows the head: it re-renders when a route or component changes it */}
      <For each={headTags()}>{(t) => <li>{t().key}</li>}</For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Belgenin head'i sanmak: statik HTML'de olup March'ın yönetmediği etiketler burada görünmez.
- İlk birleştirmeden önce çağırıp etiket beklemek: `installSeo` ya da `useHead` çalışana kadar `[]`'dir.
