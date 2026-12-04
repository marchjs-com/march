`createCollab`, birkaç kişinin aynı anda düzenlediği bir belgenin bir kopyasını kurar. Her kişinin (her sekmenin, her
cihazın) kendi kopyası vardır; kopyalar seçtiğin bir taşıyıcı üzerinden birbirine küçük işlemler gönderir ve aynı
işlemleri almış her kopya, işlemler hangi sırayla gelirse gelsin tıpatıp aynı belgeyi tutar. Bu, March'ın tüm
düzenleyicilerinin paylaştığı ortak çalışma çekirdeğidir: Spreadsheet, BlockNotes ve video düzenleyicinin inceleme
bölümü bunun üstünde çalışır; senin beyaz tahtan, form oluşturucun ya da kanban panon da bunu kullanmalı.

## Ne zaman kullanılır

- Birkaç kişi (ya da bir kişinin birkaç sekmesi) tek bir JSON belgeyi canlı düzenliyorsa: bir tablo, bir not sayfası,
  bir pano.
- Alan başına "son yazan kazanır" kuralını varlık (kim nerede), kısa kilitler ve yalnız kendi düzenlemelerini geri alan
  bir geri alma ile istiyorsan.
- İki kişinin aynı uzun metin alanına aynı anda yazdıklarını harf harf birleştirmek için değil: bu işlemsel dönüşümdür
  ve kod için SourceEditor'ın ortak çalışması yapar.

## Nasıl çalışır

Belge düz JSON'dur. Bir değişiklik bir **yolu** (`["cells", "B2"]`, `["blocks", "b7", "text"]`) yazar ya da siler;
`{ id }` nesnelerinden oluşan diziler konumla değil kimlikle adreslenir. `apply` değişiklikleri Lamport saati ve aktör
kimliğiyle damgalanmış işlemlere çevirir, burada birleştirir ve gönderir. Her yol için en yüksek damgalı işlem kazanır
(önce saat, eşitlikte aktör kimliği); bir üst yoldaki daha yeni yazım, altındaki eski yazımları gizler, böylece silinmiş
bir blok içindeki geç kalmış bir düzenleme yüzünden geri gelmez. Bir kopya bağlanınca selam verir; diğerleri tuttukları
işlemlerle ve varlıklarıyla cevap verir, geç katılan da yetişir. Liste içindeki sıra da veridir: öğelere `orderKey` ile
bir `order` anahtarı ver ve onları `ordered` ile oku.

`doc()` ve `peers()` reaktiftir: JSX'te ya da bir effect içinde oku, görünüm her değişikliği izler. `subscribe(fn)` her
birleşen değişiklikten sonra işlemler ve kaynaklarıyla (`"local"` ya da `"remote"`) seni çağırır.

## Seçenekler

- `base` (zorunlu): herkesin başladığı belge; her kopya aynı tabanı kullanmalı.
- `transport`: `{ send, onMessage }`; hazır olanlar `broadcastTransport(room)`, `memoryRoom().join()` ve
  `socketTransport(ws)`. Taşıyıcı yoksa kopya tek başına çalışır.
- `actor`: bu kopyanın kimliği (varsayılan rastgele). `name`, `color`: varlık olarak paylaşılır (`color` `"brand-blue"`
  gibi bir tema belirteci; boş bırakılırsa görünümler `peerColor(actor)` seçer).
- `history`: kendi adımlarının gittiği UndoStack (uygulama çapında biri ya da hiçbiri için `false`; varsayılan kendisi).
- `presence`: kişileri uygulamanın geri kalanına bildirmek için Presence yöneticisi (march/managers/presence'tan
  `presence()`).
- `locksFor(path)`: bir yolu koruyan kilit anahtarları; başkasının canlı kilidi altındaki düzenleme reddedilir.
- `lease`, `canSteal`, `presenceTimeout`, `now`, `join` (diğerlerinden durumlarını iste, varsayılan true), `onChange`.

## Döndürdüğü

Bir `Collab`: `doc()`, `get(path)`, `apply(changes, { label, merge, undo })`, `receive(msg)`, `subscribe(fn)`,
`setPresence(state)`, `peers()`, `undo()`, `redo()`, `canUndo()`, `canRedo()`, `history`, kilitler için `acquire` /
`renew` / `release` / `steal` / `lockOf`, `log()`, `snapshot()`, `compact(upTo)`, `clock()` ve `dispose()`.

## Örnek

```ts
import { createCollab, memoryRoom, broadcastTransport } from "march/collab";

// tek sayfada iki düzenleyici (bir gösteri, bir test)
const room = memoryRoom({ latency: 120 });
const ada = createCollab({ base: { cards: {} }, transport: room.join(), name: "Ada", color: "brand-blue" });
const can = createCollab({ base: { cards: {} }, transport: room.join(), name: "Can" });

ada.apply({ path: ["cards", "c1"], value: { title: "Bütçe", order: "i" } }, { label: "Kart ekle" });
can.apply({ path: ["cards", "c1", "title"], value: "Bütçe 2027" });
can.setPresence({ selection: ["c1"] });
// kısa süre sonra iki belge de { cards: { c1: { title: "Bütçe 2027", order: "i" } } }
await ada.undo();   // Ada'nın kartı herkeste gider; Can'ın sonraki başlık düzenlemesi onun geri alacağı şey değil

// aynı tarayıcının sekmeleri
const shared = createCollab({ base: { cells: {} }, transport: broadcastTransport("sheet-42") });
```

## Sık yapılan hatalar

- Kopyalarda farklı `base` belgeleri: o zaman sonsuza dek anlaşamazlar. Aynı tabanı yükle ya da boş başla ve bir
  kopyanın doldurmasına izin ver.
- Dizi öğelerini sırayla düzenlemek. Yollar `{ id }` nesne dizilerini kimlikle adresler; her öğeye bir kimlik ver.
- Bazı eşler işlemleri henüz görmemişken `compact()` çağırmak. Yalnız her kopyanın geçtiği bir saate kadar sıkıştır
  (bunu bir sunucu bilir).
- Varlığa büyük veri koymak: sık gönderilir ve 16 KB ile sınırlıdır.
