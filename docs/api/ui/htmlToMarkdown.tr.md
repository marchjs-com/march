`htmlToMarkdown(html)`, bir HTML parçasını (kopyalanmış bir web sayfası, bir kelime işlemciden gelen metin, bir HTML
e-posta) temiz Markdown'a çevirir. RichTextEditor biçimli içerik yapıştırdığında bunu kullanır; bir düzenleyici olmadan
aynı dönüşümü istediğinde kendin çağır; örneğin değeri Markdown olan bir alana HTML aktarırken.

## Ne zaman kullanılır

- Dışarıdan HTML alıyorsun (pano, bir içe aktarma, bir API) ve onu Markdown olarak saklamak ya da düzenlemek istiyorsun.
- RichTextEditor'ın yanında bir düzenleyici yapıyorsun ve aynı yapıştırma davranışını istiyorsun.
- Ters yön (Markdown'dan HTML'e): `Markdown` ya da `markdownNodes()` ile çiz; bu işlev onu yapmaz.
- Kaynak HTML'in her parçasını (tablolar, görseller, renkler, betikler) korumalısın: korumaz; küçük, güvenli bir alt küme
  tutar.

## Nasıl çalışır

İşlev dizeyi tarayıcının HTML ayrıştırıcısına çalıştırması için vermez. `parseHtml()` düğümleri March'ın güvenli içerik
çekirdeğiyle, bir izin listesiyle kurar: yalnızca zengin metin alt kümesinin öğeleri ve öznitelikleri kalır (paragraflar,
başlıklar, alıntı, listeler, kod blokları, satır sonları, kalın, italik, üstü çizili, satır içi kod, güvenli adresli
bağlantılar ve anma çipleri). Betikler, olay öznitelikleri, stiller, `javascript:` bağlantıları ve bilinmeyen öğeler,
hiçbir şey çalışamadan atılır. Sonuç sonra sade bloklara dönüştürülür: başıboş metin paragraf olur, `<div>` ve
`<section>` sarmalayıcıları düzleştirilir ve bir `<h1>`, `<h2>` olur; böylece yapıştırılan bir sayfa başlığı kendi belgenin
başlığını geçmez. Son olarak düğümler Markdown olarak yazılır (`**kalın**`, `[metin](adres)`, `## başlık`, `- öğe`, çitli
kod); sıradan metindeki Markdown karakterleri, düz kalsınlar diye kaçışlanır.

Bir DOM'a ihtiyaç duyar (`document` ile bir `div` oluşturur); bu yüzden tarayıcıda ya da bir `document` bulunan bir test
ortamında çağır; document olmayan bir sunucuda hata verir.

## Parametreler

- `html` - HTML metni. Bir parça yeterlidir (`<html>` ya da `<body>` gerekmez).

## Dönüş değeri

Bir Markdown dizesi. Boş ya da içeriksiz HTML boş dize verir.

## Örnek

```tsx
import { htmlToMarkdown, RichTextEditor } from "march/ui";

export function Importer() {
  let $md = "";

  const importHtml = async () => {
    // Copy rich content from anywhere, then read it as HTML and keep it as Markdown.
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (item.types.includes("text/html")) $md = htmlToMarkdown(await (await item.getType("text/html")).text());
    }
  };

  return (
    <div>
      <button on:click={importHtml}>Import from clipboard</button>
      <RichTextEditor bind:value={$md} />
    </div>
  );
}
```

## Sık yapılan hatalar

- Çıktıyı sadık bir kopya sanmak: tablolar, görseller, renkler ve yazı tipleri bilerek kaldırılır.
- Güvenilmeyen HTML'i bu işlevle denetledikten sonra başka bir şeye vermek: özgün dize değil, Markdown sonucunu kullan.
- Sunucuda çağırmak: `document` gerekir.
