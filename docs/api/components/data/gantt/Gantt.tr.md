`Gantt`, bir projeyi zaman çizelgesi olarak gösterir: her görev gün, hafta ya da ay ölçeğinde bir çubuktur, ilerlemesi
içinde dolu görünür; bitmesi gereken görevden onu bekleyen göreve oklar çekilir. Kullanıcı çubuğu sürükleyerek yeniden
planlar, uçlarını sürükleyerek süresini değiştirir, altındaki topuzu sürükleyerek ilerlemeyi ayarlar. Bir çizgi bugünü
işaretler; zaman çizelgesi kayarken görev adları solda sabit kalır. "Ne ne zaman planlı, neyin neye bağlı, ne kadar
ilerledik?" sorusunu yanıtlar.

## Ne zaman kullanılır

- Başlangıç ve bitiş tarihleri ve bağımlılıkları olan, sürükleyerek düzenlenen görevler: **Gantt**.
- Günün ya da haftanın belirli saatlerindeki etkinlikler (toplantı, rezervasyon): **Scheduler**.
- Düzenleme gerektirmeyen tarihli olayların listesi: **Timeline**.
- Durumlar arasında taşınan iş öğeleri (yapılacak, sürüyor, bitti): **Kanban**.

## Nasıl çalışır

`Gantt` bir kez çalışır. Görevlerin kendi kopyasını tutar: `tasks`'ı sinyal ya da getter olarak verirsen
(`tasks={$tasks}`) kopya, o değiştikçe onu izler; kullanıcı bir çubuğu düzenlediğinde önce kopya değişir (grafik sonucu
hemen gösterir), sonra `onChange` sana haber verir.

- **Görevler.** Bir görev `{ id, name, start, end, progress?, deps?, color?, milestone?, data? }`'dır. `start` ve `end` ISO
  günleridir (`"2026-11-03"`) ve `end` dahildir; yani bir günlük görevde ikisi eşittir. `progress` 0–1 arasıdır. `deps`,
  bu görev başlamadan önce bitmesi gereken görevlerin kimlikleridir; her birinin bitişinden bu çubuğun başlangıcına bir ok
  gider ve çakıştıkları sürece kırmızı kesik çizgili olur. `color` bir tema renk belirtecidir. `milestone: true` süresiz ve
  ilerlemesiz, bir günlük bir elmas çizer. `data` sana ait her şey olabilir.
- **Ölçek.** `scale` `"day"`, `"week"` (varsayılan) ya da `"month"`'tur; gün başına 40, 18 ve 5 px kullanırlar. Başlık
  ayları, sığdığı yerde de günleri ya da haftaları gösterir. Grafik yatay kayar ve başlangıçta bugüne kaydırılır.
- **Düzenleme.** `editable` ile (varsayılan `true`) çubuğu sürüklemek taşır, bir ucunu sürüklemek boyutlandırır, topuğu
  sürüklemek ilerlemeyi ayarlar. Aynı düzenlemeler klavyeyle de yapılır. `onChange(task)` her düzenlemeden sonra yeni
  görevi alır.
- **Basamaklama (cascade).** `cascade` ile (varsayılan `true`), bir düzenleme ardılı öncülü bitmeden başlatacaksa ardıl,
  süresini koruyarak ileri itilir; zincirin devamı da aynı şekilde. `onChange` düzenlenen görev için bir kez ve itilen her
  görev için birer kez çağrılır; hepsini kaydet. Görevlerin öncüllerle çakışmasına izin vermek için `cascade={false}` ver
  (ok bunu kırmızıyla gösterir).
- **Diğer parçalar.** `arrows` (varsayılan `true`) bağımlılık oklarını, `todayLine` (varsayılan `true`) bugün çizgisini,
  `names` (varsayılan `true`) sabit ad sütununu, `help` grafiğin altındaki ipucunu (`true`, `false` ya da kendi düğümün),
  `barLabel(task)` çubuğun içeriğini (varsayılan ad) ve `labels` yerleşik her metni (`today`, `task`, `help`,
  `helpReadonly`, `days(n)`, `done(percent)`, `after(names)`, `moved(name, start, end)`, `pushed(n)`) yönetir.
- **Boyut.** `height` px (varsayılan 420), `rowHeight` px (varsayılan 36).
- **Hareket.** `tasks` değişince çubuklar yeni tarih ve satırlarına kayar, yeni görevler büyüyerek gelir, silinenler solar,
  oklar kendini çizer, bırakılan çubuk küçük bir sıçramayla oturur. `animate={false}` kapatır; azaltılmış hareket anında
  geçer.

## Prop'lar

- `tasks` — görev dizisi, sinyali ya da getter'ı. **Zorunlu.**
- `onChange`, `onSelect` — düzenlemeden sonra (itilen her görev için de) / bir çubuğa tıklanınca ya da Enter'a basılınca.
- `scale`, `cascade`, `editable`, `arrows`, `todayLine` — davranış; her biri sinyal alır.
- `height`, `rowHeight`, `names`, `help`, `barLabel`, `labels` — boyut ve içerik.
- `animate` — `true` (varsayılan, yay), `false`, easing adı ya da `{ duration, easing, stagger, delay, enter, update, exit }`.
- `label` — erişilebilir ad (varsayılan "Project timeline"). `class` — ek sınıflar.

## Örnek

```tsx
import { Gantt, type GanttTask } from "march/components/data/gantt";

function Plan(props: { initial: GanttTask[]; save: (task: GanttTask) => Promise<void> }) {
  let $tasks: GanttTask[] = props.initial;
  let $scale: "day" | "week" | "month" = "week";
  return <section>
    <select bind:value={$scale}>
      <option value="day">Gün</option><option value="week">Hafta</option><option value="month">Ay</option>
    </select>
    {/* onChange runs for the edited task and for each task pushed by cascade: keep $tasks in sync and save */}
    <Gantt tasks={$tasks} scale={$scale} height={360}
      onChange={(task) => {
        $tasks = $tasks.map((t) => (t.id === task.id ? task : t));
        void props.save(task);
      }}
      barLabel={(task) => <>{task.name} · {Math.round((task.progress ?? 0) * 100)}%</>} />
  </section>;
}
```

## Erişilebilirlik ve klavye

Her çubuk; görevin adı, tarihleri, ilerlemesi ve öncülleriyle adlandırılmış bir düğmedir. Tab sırasında bir çubuk bulunur; ↑ ve
↓ görevler arasında gezer, Enter seçer, Alt+← ve Alt+→ görevi bir gün kaydırır, Alt+Shift+← ve → bitişini değiştirir (sağdan
sola dillerde ters). Her değişiklik bir canlı bölgede duyurulur. Bir çubuğun üstüne gelmek ya da ona odaklanmak satırını ve
oklarını vurgular. `editable={false}` iken ipucu yalnızca ↑ ↓ ile görev seçilebildiğini söyler.

## Sık yapılan hatalar

- `end`'i dışlayıcı sanmak: `end` son gündür, dahildir.
- İtilen görevleri kaydetmemek: `cascade` ile tek bir sürükleme birçok görevi değiştirebilir; her `onChange` çağrısını ele al.
- Bir kez kopya verip (`tasks={props.initial}`) sonra kendi dizini değiştirmek: grafiğin izlemesi için sinyal ver
  (`tasks={$tasks}`). Diziyi değiştirme, yenisiyle değiştir.
- Var olmayan kimliklere bağımlılık: böyle bir `deps` girdisi yok sayılır; kimlikleri kontrol et.
- Yanlış tarih metni: `"3/11/2026"` ISO günü değildir; `"2026-11-03"` yaz.
