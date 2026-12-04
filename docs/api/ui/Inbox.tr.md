`Inbox`, eksiksiz bir mesajlaşma gelen kutusudur: bir yanda hızlı bir konuşma listesi, diğer yanda açık konuşma ve bir
kenar çubuğunda ya da çip olarak sayılı etiketler. Posta, doğrudan mesajlar ve destek kuyruklarına uyar. Satırlar
göndereni, konuyu, son satırı (ya da kimin yazdığını), zamanı, okunmamış ağırlığı ve noktasını, yıldızı, sabitlemeyi,
etiket çiplerini ve ek ile bahsetme işaretlerini gösterir; açık konu altında bir ChatComposer olan bir ChatThread'dir.

## Ne zaman kullanılır

- Posta benzeri bir ekran, konuşmalı bir DM listesi, bir destek ya da moderasyon kuyruğu.
- Yalnızca tek bir konuşma: **ChatThread** + **ChatComposer**. Düz bir kişi listesi: **ListRow**'lar ya da
  **DataGrid**.

## Nasıl çalışır

`threads`, en yeniden eskiye `{ id, from, subject?, snippet?, time, unread?, starred?, pinned?, labels?, attachments?,
mention?, typing?, messages? }[]`'dir; sabitlenen konular üste çıkar. Liste sanallaştırılmıştır, bu yüzden binlerce
satır hızlı kalır.

- **Görünümler ve arama.** Tümü, Okunmamış, Yıldızlı ve her etiket birer görünümdür (`view` / `onViewChange`); arama
  kutusu gönderene, konuya ve özete göre süzer (`filter` nasıl yapılacağını değiştirir, `false` süzmeyi sana bırakır).
- **Eylemler.** Arşivle, okundu / okunmadı, yıldızla, sabitle, etiketle, ertele ve sil; tek bir satırda, açık konuda ya
  da bir seçimde (onay kutuları, shift aralıkları, toplu çubuk) çalışır. Satırlar hemen değişir ve kancan çağrılır;
  reddedilen bir promise onları geri getirir. Satırlar dokunmatikte kaydırılabilir ve fareyle bir etiketin üstüne
  sürüklenebilir.
- **Konu.** Bir konuyu açmak onu okundu yapar (`readOnOpen`), `messages`'ını gösterir ya da `loadThread` ile getirir ve
  hızlı yanıtlar sunar. `onReply` gönderir; ret, iletiyi Yeniden dene ile başarısız gösterir.
- **Yerleşim.** Geniş bir kutuda bölmeler yan yana durur (bir `details` bölmesi üçüncü sütun olabilir); `stackBelow`
  altında konu, geri düğmesiyle listenin üstüne kayar.
- **Tuşlar.** j / k gezinir, o açar, x seçer, e arşivler, s yıldızlar, u okundu durumunu değiştirir, r yanıtlar, /
  arar (hepsi değiştirilebilir).

## Prop'lar

- Veri: `threads`, `labels`, `views`, `view`, `onViewChange`, `query`, `onSearch`, `filter`, `open`, `onOpen`.
- Kancalar: `onArchive`, `onDelete`, `onRead`, `onStar`, `onPin`, `onLabel`, `onSnooze`, `onReply`, `loadThread`,
  `loadMore`.
- Davranış: `readOnOpen`, `actions`, `threadActions`, `selectable`, `swipe`, `drag`, `keys`, `presence`.
- Yerleşim ve parçalar: `labelsAs`, `layout`, `stackBelow`, `sidebarFrom`, `details`, `detailsFrom`, `detailsOpen`,
  `suggestions`, `avatar`, `chips`, `star`, `trail`, `search`, `empty`, `timeFormat`, `thread`, `composer`.
- `texts`, `icons`, `motion`, `animations`, `label`.

## Örnek

```tsx
import { Inbox } from "march/composite";

function Support() {
  let $threads = api.tickets();
  return <Inbox threads={$threads} labels={queues} onArchive={(ids) => api.close(ids)}
    loadThread={(t) => api.messages(t.id)} onReply={(t, text) => api.reply(t.id, text)} />;
}
```

## Sık yapılan hatalar

- Sabit yükseklikli bir üst öğe gerekir: liste gelen kutusunun içinde kayar, bu yüzden ona bir yükseklik (ya da bir flex
  üst öğe) ver.
- Konu nesnelerini yerinde değiştirmek: satırlar güncellensin diye yeni bir dizi (ve yeni nesneler) ver.
