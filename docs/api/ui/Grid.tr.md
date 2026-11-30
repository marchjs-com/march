`Grid` alt öğelerini, eldeki yere uyan ve asla yana taşmayan satır ve sütunlara dizer. Ya bir sütun sayısı istersin
(`cols={3}`): tablette ve telefonda azalır ve en küçük sütun genişliğinin altına inmez; ya da en az belli bir
genişlikte otomatik sütunlar istersin (`min="16rem"`): kutu ne kadar alırsa o kadar sığar. Üstüne son satırı
düzenleyebilir (`fill`, `balance`) ve her satırı en uzunu kadar yapabilir (`equal`). Hepsi CSS'tir (grid, flex-wrap,
kapsayıcı ve `:has()` kuralları); hiçbir betik bir şey ölçmez.

## Ne zaman kullanılır

- Kartlar, kutucuklar, ürünler, fotoğraflar, pano parçaları: benzer kutulardan oluşan bir küme gibi okunan her şey.
  **Grid**.
- Tek satırda ya da tek sütunda öğeler: **Stack**.
- Başlıkları ve sıralaması olan bir veri tablosu: **DataGrid** / tablo modülü.
- Çok uzun listeler (binlerce öğe): yalnızca görüneni çizen **VirtualList**.

## Nasıl çalışır

`Grid` bir kez çalışır ve prop'larından seçilen sınıflarla bir `<div class="m-grid">` döndürür. Dört kipi vardır:

- **Sütunlar** (`cols`, varsayılan): en çok `cols` eşit sütunlu bir CSS ızgarası. 1024 px ve altında 4–6 sütun 2'ye,
  640 px ve altında her ızgara 1 sütuna iner. Bundan önce, kutu en az `minCol` (varsayılan 9rem) genişliğinde `cols`
  sütuna yetmiyorsa daha az sütun kullanılır.
- **Otomatik** (`min`): en az `min` genişliğinde, sığdığı kadar sütun; satırı doldurur.
- **Flex** (`fill` ya da `balance`, aşağıdaki kip dışında): öğeler, tabanı bir sütun kesri olan bir flex satırında
  kayar; böylece kısa bir son satır büyüyebilir (`fill`) ve `balance` `:has()` kurallarıyla öğe sayısına daha uygun bir
  sütun sayısı seçebilir (4 sütunda 5 öğe 4 + 1 değil, 3 + 2 olur).
- **Yayılma** (`cols` ile `fill` ya da `equal`, `min` ve `balance` olmadan): son satırın öğelerinin boş sütunlara
  yayıldığı bir ızgara; böylece son satır dolar **ve** bütün satırlar eşit yükseklikte olabilir. Burada `minCol`,
  üretilmiş kapsayıcı sorgularının bulunduğu 9rem, 13rem ya da 17rem'den en yakınına yuvarlanır.

Kip, `cols`, `min`, `minCol`, `fill` ve `balance` oluşturulurken bir kez okunur; `gap`, `equal` ve `class` sınıf
bağlamasının içindedir ve değişebilir. Diğer prop'lar (`id`, `role`, `aria-*`, `data-*`, `style`) elemente geçer. Bir
hücrenin tek alt öğesi olan kart hücreyi yine doldurur; böylece bir satırdaki kartlar hizalanır.

## Prop'lar

- `cols` — sütun sayısı, 1–6 (dışındaki değerler sınırlanır). Varsayılan `2`.
- `min` — bir CSS uzunluğu (`"16rem"`, `"240px"`): sabit sayı yerine en az bu genişlikte otomatik sütunlar.
- `gap` — hücreler arası 0–8 boşluk belirteci adımı (0 = yok … 4 = 1rem, varsayılan … 8 = 4rem).
- `fill` — son satırın boş yerle ne yaptığı: `"stretch"` (öğeleri eşit paylaşır) ya da `"last"` (yalnızca son öğe
  büyür). Verilmezse sütunlar hizalı kalır ve satır bir boşlukla biter.
- `balance` — `true`, öğeleri satırlara daha eşit dağıtan bir sütun sayısı seçer.
- `minCol` — daha az sütuna geçmeden önce bir sütunun inebileceği en dar genişlik. Varsayılan `"9rem"`.
- `equal` — `true`, bütün ızgarada her satırı en uzunu kadar yapar. Bir satırdaki öğeler her zaman eşit boydadır.
- `class` — köke (`.m-grid`) eklenen sınıf.
- `children` — hücreler.

## Örnek

```tsx
import { Grid, Card, Button } from "march/ui";
import { For } from "march";

type Plan = { id: string; name: string; price: string };

function PlanPicker(props: { plans: Plan[]; choose: (id: string) => void }) {
  // 3 columns on desktop, 1 on phones; the last row fills, all rows equally tall
  return <Grid cols={3} gap={5} minCol="17rem" fill="stretch" equal>
    <For each={props.plans} key="id">{(plan) =>
      <Card title={plan().name} subtitle={`${plan().price} / month`}>
        <Button variant="primary" on:click={() => props.choose(plan().id)}>Choose {plan().name}</Button>
      </Card>}
    </For>
  </Grid>;
}
```

## Erişilebilirlik ve klavye

Grid rolü olmayan düz bir `div`'dir: yalnızca yerleştirir; okuma ve Tab sırası alt öğelerin kaynaktaki sırasını izler
(düzen onları hiç yeniden sıralamaz). Hücreler bir liste oluşturuyorsa ızgaraya `role="list"`, her hücreye
`role="listitem"` ver ya da içine liste öğeleri çiz. Kendine ait bir klavye davranışı yoktur.

## Sık yapılan hatalar

- Dizüstünde 6 sütun beklerken daha azını görmek: kutu dar gelince `minCol` (9rem) kazanır; onu küçült ya da daha az
  sütuna razı ol.
- `cols`'u bir sinyalden değiştirmek: sütun sınıfları bir kez yazılır. `<If>` ile başka bir Grid çiz ya da sayının
  kendiliğinden uyması için `min` kullan.
- `min` ile `fill="last"`'ı birleştirmek: otomatik sütunlar satırı doldurmak için zaten büyür; `"last"` yalnızca `cols`
  ile bir şey değiştirir.
- `gap="1rem"` yazmak: `gap` CSS uzunluğu değil, bir belirteç adımıdır (0–8).
