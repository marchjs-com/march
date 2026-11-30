`tabs`, `DockLayout` için hazır düzen ağacında bir **sekme grubu** (tek yaprak) yazar: aynı alanı paylaşan ve sekmelerle
değiştirilen bir ya da daha çok panel id'si. Panel adı veren tek oluşturucudur; `row` ve `col` yalnızca grupları düzenler.
Düz veri (`TreeSpec`) döndürür ve `Tabs` bileşeniyle ilgisi yoktur.

## Ne zaman kullanılır

Hazır düzenin her alanı için kullanılır: `tabs("editor")` tek panelli bir gruptur (tek panel de bir gruptur, tek
sekmeli), `tabs(["console", "problems"])` iki paneli tek gruba koyar. Kendi sayfanda gerçek bir sekme şeridi için `Tabs`
bileşenini kullan.

## Parametreler

- `panels`: bir panel id'si ya da id dizisi; `DockPanel.id` ile aynı id'ler.
- `options.active`: ilk gösterilen id; varsayılan ilk id.
- `options.collapsed`: şerit olarak başla (varsayılan `false`). Her grup kapalı başlayamaz: hepsi kapalıysa
  `normalize` ilk grubu açar.

## Dönüş değeri

`{ t: "tabs", panels, active, collapsed }`. Metin dizi içine alınır; argümanlar değiştirilmez.

## Örnek

```ts
import { row, col, tabs } from "march/ui";

// The inspector starts folded to a strip on the right.
const tree = () => row(
  [0.7, col([0.75, tabs("editor")], [0.25, tabs(["console", "problems"], { active: "problems" })])],
  [0.3, tabs("inspector", { collapsed: true })],
);
```

## Sık yapılan hatalar

- `panels` içinde olmayan bir id kullanmak: `restoreLayout` ve `presetLayout` bilinmeyen id'leri atar; hiçbiri kalmazsa
  grup yok olur.
- Aynı paneli iki gruba yazmak: yalnızca ilki tutulur.
- `Tabs` bileşeniyle karıştırmak; bu, bir düzen ağacı için veridir.
