`Empty`, bir liste, tablo, arama sonucu ya da bütün bir sayfa henüz boşken gösterilen şeydir. Boş bir alan yerine
burada ne olmadığını ve sırada ne yapılacağını söyler: çerçeveli bir karoda ikon, bir başlık ("Henüz proje yok"), bir
satır açıklama ve bir ya da birkaç düğme ("Yeni proje"). İyi bir boş durum çoğu zaman yeni bir kullanıcının gördüğü
ilk ekrandır; bu yüzden kısa bir rehber işi de görür.

## Ne zaman kullanılır

- Hiç öğesi olmayan bir koleksiyon (mesaj yok, sonuç yok, dosya yok): **Empty**.
- Veri hâlâ yoldaysa: Empty değil, **Loader** ya da **Skeleton**. Empty'yi ancak listenin boş olduğunu bildiğinde
  göster.
- Veri yüklenemediyse: **ErrorBox** (Yeniden dene düğmesiyle).
- Var olan içeriğin üstünde duran bir mesaj ("Filtren 3 öğeyi gizliyor"): **Alert**.
- Tablolar ve yönlendirici kendi boş durumlarını aynı `m-empty` görünümüyle çizer; senin yerleştirdiğin bir Empty
  onlarla uyumlu görünür.

## Nasıl çalışır

`Empty` bir kez çalışır ve ortalanmış bir sütun olan `<div class="m-empty">` döndürür. Yukarıdan aşağıya şunları
içerir:

1. Verildiyse ikon. `march/icons`'tan bir ikon nesnesi ya da bir metin (`"📭"` gibi bir emoji) bir **IconTile** içine
   konur (nötr ton, çerçeveli stil, büyük; `size="sm"` ile küçük). Başka her düğüm (bir çizim, bir `<img>`) karo
   olmadan olduğu gibi yerleşir.
2. Başlık, bir `<p class="m-empty-title">` içinde. `title` prop'u yoksa uygulamanın diline çevrilmiş "Nothing here yet"
   yazar. `title={false}` satırı çıkarır. Başlık bir erişimci olabilir ve canlı kalır.
3. Alt öğeler (children), `.m-empty-text` içinde: bir iki cümlelik açıklama.
4. Eylemler, `.m-empty-action` içinde, ortalanmış ve satır kaydıran bir dizide. Düz düğümler olduğu gibi yerleşir;
   `action()` nesneleri ActionButton'a dönüşür, böylece aynı eylem (yetki kontrolü ve bekleme durumuyla) burada da
   menülerde de çalışır.

Empty'nin durumu, zamanlayıcısı ya da dinleyicisi yoktur. Listenin çevresindeki `<If>` / `<Else>` ile göster; o dalla
birlikte oluşturulur ve kaldırılır.

## Prop'lar

- `icon` — bir ikon nesnesi, bir emoji / kısa metin ya da kendi düğümün. İkon istemiyorsan verme.
- `title` — ana satır: metin ya da erişimci. Varsayılan "Nothing here yet" (çevrilir); `false` gizler.
- `children` — başlığın altındaki açıklama. Neden boş olduğunu ve sırada ne olduğunu söyle.
- `action` — sonraki adım: tek düğüm, düğüm listesi ya da `action()` nesneleri.
- `size` — `"md"` (varsayılan): bol boşluk ve görünüm yazı tipinde başlık; bir sayfa ya da büyük bir panel için.
  `"sm"`: sıkı boşluklar, daha küçük sade başlık ve küçük karo; bir yan panel, açılır liste ya da açılır pencere için.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { Empty, Button, action } from "march/ui";
import { inbox, search } from "march/icons";

function ProjectList(props: { projects: { id: string; name: string }[]; query: string; clear: () => void }) {
  // an action() object: rendered as a button, its permission rule and pending state included
  const create = action("New project", async () => { /* open the create dialog */ });
  return <If when={props.projects.length > 0}>
    <ul><For each={props.projects} key="id">{(p) => <li>{p().name}</li>}</For></ul>
    <Else>
      <If when={props.query}>
        {/* a search with no result: compact, with a way back */}
        <Empty size="sm" icon={search} title={`No project matches "${props.query}"`}
          action={<Button variant="ghost" size="sm" on:click={props.clear}>Clear search</Button>} />
        <Else>
          {/* the first visit: explain and offer the first step */}
          <Empty icon={inbox} title="No projects yet" action={[create]}>
            Projects keep your files, tasks and people together. Create one to get started.
          </Empty>
        </Else>
      </If>
    </Else>
  </If>;
}
```

## Erişilebilirlik ve klavye

Empty, okuma sırasındaki düz içeriktir: başlık bir paragraftır (başlık öğesi değildir, sayfanın başlık yapısını
bozmaz; sayfan orada bir başlık istiyorsa kendin sar), karodaki ikon ya da emoji süs amaçlıdır (`aria-hidden`; kendi
düğümün olduğu gibi yerleşir, süs amaçlı bir `<img>`'e boş `alt` ver) ve eylemler Tab ile ulaşılan sıradan
düğmelerdir. Canlı bir bölge değildir: kullanıcı çalışırken liste boşalırsa (bir silme işleminden sonra) bunu
`march/managers`'taki `announce()` ile ya da bir **LiveStatus** ile duyur.

## Sık yapılan hatalar

- Veri yüklenirken Empty göstermek: kullanıcı "Henüz proje yok" yazısını okuyup gider. Önce yükleniyor durumuna bak.
- Yalnızca "Veri yok" yazmak: neyin eksik olduğunu ve sırada ne yapılacağını söyle, eylemi de ekle.
- `"inbox"` gibi bir ikon adı metni vermek: metin olduğu gibi gösterilir (emoji içindir). Bunun yerine ikon nesnesini
  `march/icons`'tan içe aktar.
- `size`'ı sonradan bir sinyalle değiştirmek: sınıf izler, ama ikon karosu oluşturulduğu boyutta kalır.
