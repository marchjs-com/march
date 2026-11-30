`configureDirty`, kaydedilmemiş değişiklik yöneticisinin kullanıcıyı iş kaybından nasıl uyaracağını ayarlar. Yönetici
(`dirtyState()`), uygulamanızın kaydedilmemiş değişiklik taşıyan parçalarının listesini tutar: bir form, bir taslak, bir
belge. Liste boş olmadığı sürece sekme kapanmadan ya da yenilenmeden önce tarayıcıdan uyarı isteyebilir, yönlendirici
sayfadan çıkmadan önce soru sorabilir. Bu fonksiyon iki korumayı açıp kapatır ve soruyu değiştirmenizi sağlar.

## Ne zaman kullanılır

- Yerleşik onay penceresi yerine kendi "kaydetmeden çıkılsın mı?" penceresini istiyorsanız.
- Uygulamanızın bir bölümü çıkışı zaten yönetiyorsa (otomatik kaydeden bir editör gibi) ve bir korumayı kapatmak
  istiyorsanız: `warnOnUnload: false` ya da `guardRoutes: false`.
- Varsayılanlar uygunsa (iki koruma açık, yerleşik pencere) hiç çağırmazsınız; yalnız `track()` ya da `mark()` kullanırsınız.

## Nasıl çalışır

`configureDirty(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır; böylece `beforeunload` dinleyicisi ve
yönlendirici koruması kaldırılır. Sonraki `dirtyState()` çağrısı yeni seçeneklerle yeni bir örnek üretir. Eski örnekte
izlenen kayıtlar gider; bu yüzden herhangi bir form kendini kaydetmeden önce, uygulama başlarken yapılandırın.

## Parametreler

- `config.warnOnUnload` — `true` (varsayılan): bir şey kirliyken sekmeyi kapatmak ya da yenilemek tarayıcının kendi
  "Siteden ayrılınsın mı?" uyarısını gösterir. Metni tarayıcı belirler, değiştirilemez.
- `config.guardRoutes` — `true` (varsayılan): bir şey kirliyken yönlendirici gezintisi önce `confirmLeave()` çağırır ve
  cevap hayırsa sayfada kalır.
- `config.confirm` — `(items: DirtyEntry[]) => boolean | Promise<boolean>` ya da `null` (varsayılan). Kirli kayıtları
  (`id`, `label`, `dirty`, isteğe bağlı `save`) alır ve ayrılmak için `true` döner. `null` iken yönetici etiketleri
  listeleyen March onay penceresini ("Leave without saving?") gösterir.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureDirty, dirtyState } from "march/managers";
import { confirm } from "march/ui";

// Ask with our own wording
configureDirty({
  confirm: (items) =>
    confirm({ title: "Discard changes?", message: items.map((i) => i.label).join(", "), danger: true }),
});

// Elsewhere: a component reports its state
dirtyState().track("profile", () => form.dirty(), "Profile form");
```

## Sık yapılan hatalar

- Formlar `track()` çağırdıktan sonra yapılandırmak: yeniden yapılandırma bu kayıtları siler.
- `confirm` içinden `undefined` dönmek: kullanıcıyı yalnız `true` çıkarır.
- Tarayıcının `beforeunload` metnini değiştirmeyi beklemek. Tarayıcılar özel mesajı yok sayar; kendi metninizi
  yalnız `confirm` (yönlendirici gezintisi) gösterebilir.
