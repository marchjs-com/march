`ListDetail`, klasik "ana / ayrıntı" yerleşimidir: bir yanda liste, öbür yanda seçili öğenin ayrıntısı (gelen kutusu ve
açık ileti, kullanıcılar ve profilleri). Geniş ekranda ikisi yan yana görünür; dar ekranda (768 px ve altı) aynı anda yalnızca biri
görünür: bir şey seçilene dek liste, sonra Geri düğmeli ayrıntı. İki bölmeyi ve seçimi sen verirsin; yerleşimi o yapar.

## Ne zaman kullanılır

- Telefonda da çalışması gereken her "listeden seç, daha fazlasını gör" ekranı.
- Başlıklı, sekmeli, eylemli bir sayfa çerçevesi: ListDetail'i bir **Page** içine koy.
- Kullanıcının boyutlandırabildiği ya da katlayabildiği iki bölme: **DockLayout** ya da **Splitter**.
- Satırların bir pencere ya da yeni bir rota açtığı liste: gerekmez.

## Nasıl çalışır

İki çocuklu bir `<div class="m-ld">`'dir: liste bölmesi ve ayrıntı bölmesi (yardımcı teknolojiler için "Details" etiketli
bir bölge). `selected` doğru (truthy) olduğu sürece kök `m-ld-has-detail` sınıfını alır; stil dosyası dar ekranlarda
bölmeler arasında geçişi bununla yapar (geniş ekranda ikisi hep görünür).

- **Liste bölmesi** `list`'i olduğu gibi gösterir.
- **Ayrıntı bölmesi**, `selected` doğruyken: bir Geri düğmesi (yalnız `onBack` verdiysen) ve `detail`'i gösterir.
  `detail` argümansız bir fonksiyonsa bölme her gösterildiğinde çağrılır; böylece güncel sinyalleri okuyabilir
  (`detail={() => <UserDetail id={$id} />}`). Değilse verildiği gibi gösterilir.
- **Hiçbir şey seçili değilken** ayrıntı bölmesi `empty`'yi ya da yerleşik "Select an item to see its details."
  iletisini gösterir.

`selected` bir değer ya da fonksiyon olabilir; yalnızca doğru ya da yanlış olması yeter: bir id, bir nesne ya da `null`
hepsi çalışır. Bileşen listeni bilmez: bir satıra tıklanınca kendi seçim sinyalini sen ayarlarsın.

## Prop'lar

- `list` — liste bölmesinin içeriği.
- `detail` — ayrıntı bölmesinin içeriği ya da onu döndüren argümansız bir fonksiyon.
- `selected` — bir öğe seçiliyken doğru. Dar ekranlarda hangi bölmenin görüneceğini belirler.
- `onBack` — Geri düğmesi bunu çağırır; düğme yalnızca bunu verirsen vardır. Genelde seçimi temizler.
- `empty` — hiçbir şey seçili değilken ayrıntı bölmesinde gösterilen (varsayılan: küçük bir "Select an item…" iletisi).
- `listLabel` — liste bölmesinin `aria-label`'ı.
- `detailLabel` — ayrıntı bölmesinin `aria-label`'ı (varsayılan "Details").
- `class` — köke ek sınıflar.

## Örnek

```tsx
import { ListDetail, Button } from "march/ui";

function Inbox(props: { messages: { id: string; subject: string; body: string }[] }) {
  let $id: string | null = null;
  const current = () => props.messages.find((m) => m.id === $id);
  return <ListDetail
    listLabel="Messages"
    selected={$id}
    onBack={() => { $id = null; }}
    list={<ul>
      <For each={props.messages} key="id">{(m) =>
        <li><Button variant="ghost" on:click={() => { $id = m().id; }}>{m().subject}</Button></li>}
      </For>
    </ul>}
    detail={() => <article><h2>{current()?.subject}</h2><p>{current()?.body}</p></article>}
  />;
}
```

## Erişilebilirlik ve klavye

Ayrıntı bölmesi erişilebilir adı olan bir `region`'dır. Geri düğmesi normal bir düğmedir (Tab, Enter). Telefonda
ayrıntı açılınca odağı ona taşımak sana kalır (örneğin başlığına odaklan).

## Sık yapılan hatalar

- `onBack` verip içinde seçimi temizlememek: Geri düğmesi hiçbir şey yapmıyor gibi görünür.
- `0` ya da `""`'ın geçerli id olduğu yerde `selected={$id}` vermek: bunlar yanlış (falsy) sayılır ve "seçim yok" olur.
  Bir nesne kullan ya da açıkça karşılaştır (`selected={$id !== null}`).
- Telefonda listeye içeriğinden küçük sabit yükseklik vermek: bölmeler kendiliğinden kaydırma kabı değildir.
