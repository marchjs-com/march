`SourceControl`, bir IDE'nin git panelidir: geliştiricinin neyin değiştiğini gördüğü, hazırlayıp commit'lediği, geçmişe
baktığı, dalları değiştirip birleştirdiği, işi stash'lediği ve GitHub ile konuştuğu tek bir yan panel. Tarayıcıda git'i
`march/fs` dosya sistemi üzerinde uygulayan `march/git` üzerine kuruludur; sunucu ya da komut satırı gerekmez.

## Ne zaman kullanılır

- Gerçek depolarla çalışan tarayıcı içi düzenleyici ya da IDE (MarchIDE'nin `layout: project` düzeni onu Source Control
  etkinliği olarak kullanır).
- İnsanların dosya düzenlediği ve git arayüzü yazmadan geçmiş, dal ve eşitleme istediğiniz her uygulama.
- Genel bir "belge sürüm geçmişi" bileşeni değildir: git konuşur. Basit geri alma ya da revizyon listesi için UndoRedo ya da
  kendi listenizi kullanın.

## Nasıl çalışır

`march/git` ile (`openRepo`, `initRepo`, `clone`) bir dosya sistemi üzerinde depoyu açar ya da oluşturur ve panele `repo`
olarak verirsiniz (deponun kendisi ya da bir erişimci / sinyali). `repo` değişebilir: panel onu izler. Deponun
sinyallerini (değişiklikler, sürüm) okur; pencere odak alınca ya da dosya sistemi değişiklik bildirince yenilenir. Her eylem
tek bir meşgul satırından geçer; yani iki git işlemi asla çakışmaz, hatalar toast olur; eksik yazar bir kez sorulur ve
saklanır.

Panelin içeriği (her bölüm `views` ile gizlenebilir ya da yeniden sıralanabilir):

- **Başlık**: dal seçici (geçiş, yeni dal, uzak dalı izleyen dal olarak alma), eşitleme (geride ve ileride kalan
  commit'leri gösterir; önce pull, sonra push), yenile ve fetch, pull, pull (rebase), push, force push, stash, etiket, uzak
  ekleme, GitHub deposu oluşturma, pull request açma ve klonlama içeren menü.
- **Commit kutusu**: mesaj (Ctrl/⌘+Enter commit'ler; Shift ile commit'leyip push eder), Commit, Commit & push, Amend. Hazırlanmış
  bir şey yoksa önce hepsini hazırlamayı önerir.
- **Değişiklikler**: çakışmalar, hazırlanmış ve hazırlanmamış dosyalar ve durum harfleri (A eklendi, M değişti, D silindi, U
  izlenmiyor, R yeniden adlandırıldı, ! çakışma). Bir satır farkını açar; **parça (hunk) başına** Stage / Unstage / Discard
  vardır. Çakışmalı dosya **çözücüyü** açar: her çakışma için mevcut olanı koru, gelen olanı al ya da ikisini de tut.
- Bir merge, rebase ya da cherry-pick çakışmaları beklerken **işlem şeridi**: Continue ya da Abort.
- **Geçmiş**: dal ve etiket çipleriyle commit grafiği; bir commit dosyalarını ve eylemlerini gösterir (checkout, buradan dal
  aç, cherry-pick, etiket, reset, kimliği kopyala).
- **Dallar** (yerel, uzak, etiketler, uzaklar) ve **Stash'ler** (uygula, pop, sil).
- **GitHub**: yapıştırılan belirteçle ya da `githubClientId` verirseniz cihaz akışıyla giriş; depo oluşturup push etme;
  pull request açma. Belirteçler `vault`'a gider ve bir daha gösterilmez.

## Prop'lar

- `repo`: depo ya da bir erişimcisi. Depo yoksa panel "Initialize" ve "Clone" sunar.
- `onInit`: yeni depo oluşturur (dosya sisteminizde `initRepo` çağırıp `repo`'yu ayarlayın).
- `onClone(url, options)`: bir adresi klonlar (seçeneklerle `clone` çağırıp `repo`'yu ayarlayın).
- `vault`: uygulamanızca açılmış bir `march/vault` belirteç deposu. Yoksa kullanıcıdan her girişte kimlik bilgisi istenir.
- `corsProxy`: sayfada çalışırken github.com'un git uçları için CORS vekili (`march/git`'ten `GITHUB_PROXY`).
- `githubClientId`: "GitHub ile giriş" (cihaz akışı) için bir OAuth uygulamasının istemci kimliği.
- `author`: yeni commit'ler için `{ name, email }`; yoksa deponun `user.name` / `user.email` değeri.
- `onOpenFile(path)`: bir dosyayı düzenleyicinizde açar (satırın "Open file" eylemi).
- `onOpenDiff({ title, path, left, right })`: farkı kendi düzenleyicinizde gösterir; yoksa farklar satır içinde açılır.
- `onFilesChanged()`: bir checkout, pull, merge, stash ya da discard dosyaları değiştirdikten sonra çağrılır; ağacınızı ve
  düzenleyicilerinizi yeniden okuyun.
- `views`: gösterilen bölümler, sırayla (varsayılan `changes`, `history`, `branches`, `stashes`); `view`: ilk gösterilen.
- `motion`: giriş animasyonları (varsayılan `true`; azaltılmış hareket her zaman dikkate alınır).
- `historyLimit`: ilk yüklenen commit sayısı (varsayılan 200; "Load more" bir o kadar ekler).
- `labels`: sekmeler ve ana düğmeler için kendi metinleriniz (`changes`, `history`, `branches`, `stashes`, `message`,
  `commit`, `commitPush`, `amend`, `staged`, `unstaged`, `conflicts`, `noChanges`, `noRepo`, `init`, `clone`, `sync`,
  `fetch`, `pull`, `push`).
- `height`: CSS uzunluğu; varsayılan ebeveynini doldurur. `class`: köke (`m-scm`) eklenen sınıflar.

## Örnek

```tsx
import { signal } from "march";
import { SourceControl } from "march/components/composite/source-control";
import { openRepo, initRepo, clone, GITHUB_PROXY } from "march/git";
import { createVault } from "march/vault";

// fs: any march/fs FileSystem (IndexedDB, a local folder...)
const repo = signal(await openRepo(fs).catch(() => null));

<SourceControl
  repo={repo}
  vault={createVault()}                        // GitHub tokens are kept encrypted here
  corsProxy={GITHUB_PROXY}                     // github.com's git endpoints from a page
  onInit={async () => repo.set(await initRepo(fs))}
  onClone={async (url, o) => repo.set(await clone(fs, url, o))}
  onOpenFile={(path) => editor.open(path)}
  onFilesChanged={() => explorer.reload()}
/>
```

## Erişilebilirlik ve klavye

Her satır `aria-expanded` taşıyan bir düğmedir (Enter ya da Space açar). Satır eylemleri etiketli ikon düğmeleridir ve klavye
odağında da görünür. Meşgul satırı nazik bir canlı bölge, işlem şeridi bir uyarıdır. İletişim kutuları Dialog'dur (odak
tuzağı, Escape kapatır, etiketli alanlar, Enter gönderir). Mesaj kutusunda Ctrl/⌘+Enter commit'ler.

## Sık yapılan hatalar

- `onFilesChanged`'i işlememek: checkout ya da pull sonrası dosya ağacınız ve açık düzenleyicileriniz, yeniden
  okumazsanız eski dosyaları gösterir.
- Sayfadan `corsProxy` olmadan GitHub'a gitmek: tarayıcılar istekleri engeller.
- Belirteci `labels` ya da prop'lara koymak; `vault` kullanın. Panel saklı belirteçleri asla göstermez.
- Yükseklik vermemek: panel ebeveynini doldurur, yani ebeveynin bir boyutu olmalı.
