`For`, bir listenin **her öğesi için bir içerik bloğu** çizer ve listeyi veriyle senkron tutar. Dizi değiştiğinde yeni
olan satırları ekler, gidenleri kaldırır, yer değiştirenleri taşır, geri kalanlara dokunmaz. March'ın döngüsüdür; liste
değişebiliyorsa `items.map(...)` yerine bunu kullan.

## Ne zaman kullanılır

- Sayfa açıkken değişen her liste: yapılacaklar, mesajlar, arama sonuçları, tablo satırları.
- Bir sinyalden gelen liste: `<For each={$todos} key="id">`.
- Hiç değişmeyen liste (sabit menü): `items.map(...)` yeterli, ama `For` ucuzdur.
- "Boş" iletisi: `fallback` prop'u.
- Bir koşula göre başka bir şey göstermek: `If`; birkaçından birini seçmek: `Switch`.

## Nasıl çalışır: zihinsel model

`For` her öğe için bir **satır** oluşturur. Satır küçük bir sahiptir: o öğenin DOM düğümleri ile içinde oluşturulan her
etki, dinleyici ve alt bileşen. Satırlar bir **anahtarla** (key) tanınır. `each` yeni bir dizi ürettiğinde March yeni
öğeleri eski satırlarla **anahtara göre** eşler:

- aynı anahtar → satır korunur, düğümleri sayfada kalır, yalnız `item` ve `index` güncellenir. Satırda `item()`'ı okuyan
  ne varsa güncellenir; başka hiçbir şey yeniden çizilmez. Satırın içindeki durum (bir input'un değeri, bir bileşenin
  sinyalleri, kaydırma konumu) korunur.
- yeni anahtar → satır oluşturulur (children fonksiyonun onun için bir kez çalışır).
- anahtar yok → satır yok edilir: etkiler ve `onCleanup` çalışır, DOM kaldırılır.
- sıra değişti → gereken en az DOM taşıma yapılır (her satır değil).

`key` verilmezse anahtar **öğenin kendisidir** (`===` ile karşılaştırılır). Metin ve sayılar için doğrudur; nesneler için
kararlı bir kimlik ver, çünkü aynı kimlikli bir nesnenin yenisiyle (sunucudan gelen yeni kopya) değişmesi satırı yeniden
oluşturmamalı, *güncellemelidir*.

Children fonksiyonu **satır başına bir kez** çalışır ve iki **erişimci** (accessor) alır: `item` ve `index`. Okumak için
çağır (`item().title`, `index()`). Bunlar sinyaldir; o satırın öğesi aynı anahtarlı bir nesneyle değiştirilirse
`{item().title}` canlı kalır. Tek parametreli `(item) => …` yazarsan satır için index sinyali oluşturulmaz; uzun listelerde
bellek kazandırır.

`each` dizi, sinyal ya da dizi döndüren fonksiyon olabilir; `null` / `undefined` boş sayılır.

## Prop'lar

- `each` — liste: dizi, sinyal ya da fonksiyon. Zorunlu.
- `key` — özellik adı (`"id"`) ya da `(item) => key` fonksiyonu. Varsayılan: öğenin kendisi. Anahtarlar listede benzersiz olmalı.
- `children` — satır fonksiyonu `(item, index) => content`. Zorunlu; fonksiyon yoksa geliştirmede hata fırlatır.
- `fallback` — liste boşken gösterilir.
- `animate` — `march/motion` yüklüyse taşıma ve giriş canlandırılır (FLIP); kaldırılan satırlar hemen çıkar (çıkış animasyonu için `transition:` kullan). Bazı hızlı yolları kapatır.

## Örnek

```tsx
import { For } from "march";

type Todo = { id: number; title: string; done: boolean };

function TodoList(props: { todos: Todo[]; toggle: (id: number) => void }) {
  return <ul>
    <For each={props.todos} key="id" fallback={<li class="empty">Nothing to do</li>}>
      {/* item and index are accessors: call them */}
      {(todo, index) => <li class:done={todo().done}>
        <span>{index() + 1}.</span>
        <label>
          <input type="checkbox" checked={todo().done} on:change={() => props.toggle(todo().id)} />
          {todo().title}
        </label>
      </li>}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- `{(todo) => <li>{todo.title}</li>}` yazmak: `todo` bir fonksiyondur; `todo().title` kullan.
- Nesneler için `key` vermemek: yeniden çekmeden sonra yeni nesneler eskilere `===` olmadığından her satır yeniden
  oluşturulur ve durumunu kaybeder.
- Yinelenen anahtarlar: satırlar yanlış öğelerle eşleşir; anahtarları benzersiz yap.
- Diziyi yerinde değiştirmek (`todos.push(x)`): March aynı diziyi görür. Değiştir (`$todos = [...$todos, x]`).
- `item()`'ı JSX dışında bir kez okuyup (`const t = todo()`) izlemesini beklemek: onu gösterdiğin yerde oku.
