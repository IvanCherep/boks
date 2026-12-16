/**
 * Turns whatever a Supabase call rejected with into a sentence worth showing.
 *
 * Nothing thrown by `supabase-js` is an `Error`: a PostgREST or GoTrue failure
 * arrives as a plain object carrying `message` and `code`. Every screen tested
 * it with `error instanceof Error ? error.message : "Could not ..."`, so every
 * refusal the database had written a message for - "That nickname is taken.",
 * a daily limit, a length rule - was replaced by a generic line. The reader was
 * told that something went wrong but never what, which is indistinguishable
 * from the action having silently done nothing.
 */

import {
  deviceLanguages,
  readUiLanguagePreference,
  resolveUiLanguage,
  type UiLanguage,
} from "@/lib/i18n/ui-language";

/** Outside React: the interface language this page is showing. English on the server and in tests. */
function pageLanguage(): UiLanguage {
  if (typeof window === "undefined") return "en";
  return resolveUiLanguage(readUiLanguagePreference(), deviceLanguages());
}

/**
 * Fragments that mark a message as database plumbing rather than something a
 * person asked for. These reach a reader as noise at best, and at worst name
 * internal tables, so they are replaced by the caller's fallback. They are the
 * signature of a bug on our side; the deliberate `raise exception` messages in
 * the RPCs read as ordinary sentences and pass through.
 */
const internalMessageMarkers = [
  "violates",
  "duplicate key",
  "syntax error",
  "does not exist",
  "permission denied for",
  "invalid input syntax",
  "null value in column",
  "out of range",
  "deadlock",
  "could not serialize",
  "jwt",
  "row-level security",
  // The browser's own words for a request that never reached the server
  // (Chrome, Firefox, Safari): the caller's "try again" says it better.
  "failed to fetch",
  "networkerror",
  "load failed",
];

function messageOf(error: unknown) {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

export function isReadableBoksError(message: string) {
  if (!message.trim()) return false;
  const normalized = message.toLowerCase();
  return !internalMessageMarkers.some((marker) => normalized.includes(marker));
}

/**
 * The sentences a reader can be shown that are written in English somewhere
 * we do not render - the database's `raise exception` messages and the
 * sign-in explanations - in Russian. Exact sentences, because the database
 * is the authority on its rules and its wording; an unknown sentence stays
 * English rather than becoming a wrong guess.
 */
const russianSentences: Record<string, string> = {
  "That nickname is taken.": "Этот никнейм уже занят.",
  "This @nickname is already taken.": "Этот @никнейм уже занят.",
  "That nickname is reserved.": "Этот никнейм зарезервирован.",
  "Enter a nickname.": "Введите никнейм.",
  "A nickname is required.": "Нужен никнейм.",
  "A nickname can only use English letters, numbers and underscores.":
    "В никнейме можно использовать только латинские буквы, цифры и подчёркивания.",
  "A nickname has to start with a letter.": "Никнейм должен начинаться с буквы.",
  "Use at least 3 characters for @nickname.": "В @никнейме должно быть не меньше 3 символов.",
  "Type your nickname exactly to confirm.": "Для подтверждения введите свой никнейм точно.",
  "Sign in required.": "Нужно войти.",
  "Permanent sign in required.": "Нужно войти в аккаунт.",
  "A permanent user account is required.": "Нужен аккаунт.",
  "Sign in required to update your profile.": "Войдите, чтобы изменить профиль.",
  "Sign in to delete your account.": "Войдите, чтобы удалить аккаунт.",
  "Sign in to follow an author.": "Войдите, чтобы подписаться на автора.",
  "Sign in to comment.": "Войдите, чтобы комментировать.",
  "Sign up or sign in to comment.": "Войдите или зарегистрируйтесь, чтобы комментировать.",
  "Create a free account to join the conversation.": "Создайте бесплатный аккаунт, чтобы участвовать в обсуждении.",
  "Create a free account to like comments.": "Создайте бесплатный аккаунт, чтобы лайкать комментарии.",
  "Choose your @nickname before commenting.": "Выберите @никнейм, прежде чем комментировать.",
  "Create your reading profile before commenting.": "Создайте профиль читателя, прежде чем комментировать.",
  "Accept the boks terms before using this feature.": "Чтобы пользоваться этим, примите условия boks.",
  "A comment must be between 1 and 1200 characters.": "Комментарий должен быть от 1 до 1200 символов.",
  "Comments must be 1200 characters or fewer.": "Комментарий - не больше 1200 символов.",
  "Write a comment before sending.": "Сначала напишите комментарий.",
  "Replies can be one level deep.": "Отвечать можно только на один уровень.",
  "A reply must belong to the same boks.": "Ответ должен относиться к тому же тексту.",
  "That comment is no longer available.": "Этот комментарий больше недоступен.",
  "That comment no longer exists.": "Этого комментария больше нет.",
  "That conversation is no longer available.": "Это обсуждение больше недоступно.",
  "This boks is not available for comments.": "Этот текст закрыт для комментариев.",
  "You can delete only your own comments.": "Удалять можно только свои комментарии.",
  "You cannot follow yourself.": "Нельзя подписаться на себя.",
  "That author has nothing published.": "У этого автора пока ничего не опубликовано.",
  "This boks account is suspended.": "Этот аккаунт boks заблокирован.",
  "An admin account cannot delete itself. Remove its admin access first.":
    "Аккаунт администратора не может удалить себя. Сначала снимите права администратора.",
  "Admins cannot delete their own account.": "Администратор не может удалить свой аккаунт.",
  "Event limit reached. Try again later.": "Слишком много событий. Попробуйте позже.",
  "Feed request limit reached. Try again later.": "Слишком много запросов ленты. Попробуйте позже.",
  "Write a line or two first.": "Сначала напишите пару строк.",
  "Write your name or pen name.": "Напишите имя или псевдоним.",
  "No Boks Series left to make. Write to us for more.": "Генерации Boks Series закончились. Напишите нам, и мы добавим.",
  "No account with that @name.": "Аккаунта с таким @ником нет.",
  "From 0 to 200 Boks Series.": "От 0 до 200 Boks Series.",
  "They have already made more than that.": "Автор уже сделал больше.",
  "Add at least one link: where your readers are.": "Добавьте хотя бы одну ссылку — где вас читают.",
  "Leave a way to reach you.": "Оставьте способ связаться с вами.",
  "Three applications a day is the most. We will write to you.": "Не больше трёх заявок в день. Мы вам напишем.",
  // Line of the day and Guess the author.
  "Choose a line of at most 280 characters.": "Выберите строку не длиннее 280 знаков.",
  "This bok is no longer available.": "Этот бок больше недоступен.",
  "Only words from the bok itself can be sent.": "Отправить можно только слова из самого бока.",
  "Only words from the bok itself can be saved.": "Сохранить можно только слова из самого бока.",
  "That is a lot of lines for one day. Send more tomorrow.": "Сегодня отправлено очень много строк. Продолжите завтра.",
  "Your saved lines are full. Remove a few first.": "Сохранённых строк слишком много. Сначала уберите несколько.",
  "Choose one of the three names.": "Выберите одно из трёх имён.",
  "This issue is closed.": "Этот выпуск уже закрыт.",
  "This date has passed.": "Эта дата уже прошла.",
  "This issue is already published and can no longer change.": "Выпуск уже опубликован и больше не меняется.",
  "That text is no longer available. Replace it or choose another.": "Этот текст больше недоступен. Замените его или выберите другой.",
  "Choose one of the three texts.": "Выберите один из трёх текстов.",
  "The catalogue has no other short text to offer. Add short catalogue texts first.": "В каталоге нет другого короткого текста. Сначала добавьте короткие тексты.",
  "That is five notes in an hour - thank you, genuinely. Send more a little later.":
    "Пять сообщений за час - спасибо, правда. Остальное пришлите чуть позже.",
  "Enter your email.": "Введите email.",
  "Supabase is not configured.": "Сервер не настроен.",
  // Publishing from My page (docs/author-publishing.md).
  "Publishing straight away is open to verified authors; send the text for review instead.":
    "Публиковать сразу могут верифицированные авторы; отправьте текст на проверку.",
  "Pictures are drawn for verified authors.": "Картинки рисуем для верифицированных авторов.",
  "Which piece is the picture for?": "Для какого бока картинка?",
  "Which piece is this?": "Какой это бок?",
  "This piece belongs to another account.": "Этот бок принадлежит другому аккаунту.",
  "Only the piece's author can name its music.": "Авторов музыки указывает автор текста.",
  "Keep the music credit under 200 characters.": "Строка про музыку должна быть короче 200 знаков.",
  "Both pictures for this piece are already drawn. Upload your own to replace them.":
    "Оба варианта для этого бока уже нарисованы. Чтобы заменить, загрузите свою картинку.",
  "That is all the pictures for today. Tomorrow there will be more; your own can be uploaded now.":
    "На сегодня картинки закончились. Завтра будут новые, а свою можно загрузить прямо сейчас.",
  "The title is longer than 120 characters.": "Название длиннее 120 знаков.",
  "Where does the picture come from?": "Откуда эта картинка?",
  "The picture could not be read.": "Не удалось прочитать картинку. Попробуйте другую.",
  "This piece is with the team; it can be changed from My texts.": "Этот бок у редакции; изменить его можно в «Моих текстах».",
  "This piece already has its cover; replace it here.": "У этого бока уже есть обложка; замените её здесь.",
  "You already have this exact text on your page.": "Такой же текст уже есть на вашей странице.",
  // The author's voice (`20261122120000_boks_author_voice.sql`, `app/api/author/voice`).
  "Record or attach your reading first: a bok goes out with the author's voice.": "Сначала запишите или прикрепите чтение: бок выходит с голосом автора.",
  "A bok goes to the editors with the author's voice, from My page. Publishing is open to authors the editors invited.": "Бок уходит в редакцию вместе с голосом автора, со страницы «Моя страница». Публиковаться могут авторы, которых пригласила редакция.",
  "That is not a recording of this piece.": "Это не запись этого бока.",
  "The recording is larger than 25 MB.": "Запись больше 25 МБ.",
  "The recording is longer than 15 minutes.": "Запись длиннее 15 минут.",
  "The recording is too short.": "Запись слишком короткая.",
  "This file is not a recording we can read.": "Этот файл не похож на запись, которую мы можем прочитать.",
  "This kind of recording is not accepted: mp3, m4a, wav, ogg or webm.": "Такую запись не принимаем: подойдут mp3, m4a, wav, ogg или webm.",
  "Which text does the recording read?": "Какой текст читается в записи?",
  "No such take.": "Такого дубля нет.",
  "The recording could not be saved. Try again.": "Запись не сохранилась. Попробуйте ещё раз.",
  // The editors' reasoned answer (`20261122140000_boks_editor_decisions.sql`) and the hidden Series recorder.
  "The editors cannot publish this piece. If you disagree, write to them in Requests and ideas.": "Редакция не сможет выпустить этот текст. Если не согласны, напишите нам в «Просьбы и предложения».",
  "The editors asked for a new recording: record or upload the reading again.": "Редакция попросила новую запись: запишите или загрузите чтение ещё раз.",
  "Return it for changes or refuse it.": "Верните на доработку или откажите.",
  "Choose what the reason is about: the recording, the text, the law or other.": "Выберите, о чём причина: запись, текст, законодательство или другое.",
  "Write the reason the author will read.": "Напишите причину, которую прочитает автор.",
  "The reason is longer than 2000 characters.": "Причина длиннее 2000 знаков.",
  "Only a piece sent from My page and waiting for the editors can be returned or refused here.": "Вернуть или отказать здесь можно только бок, отправленный с «Моей страницы» и ждущий редакцию.",
  "This piece was not refused here.": "Этому боку здесь не отказывали.",
  // From a voiced piece to its Boks Series (`20261122200000_boks_author_series_flow.sql`).
  "The editors are already making the Boks Series for this piece; it cannot be changed now.": "Редакция уже готовит Boks Series для этого бока, поэтому изменить его сейчас нельзя.",
  "The editors are already making the Boks Series for this piece, so it cannot be taken back. Write to them in Requests and ideas.": "Редакция уже работает над серией для этого бока, поэтому отозвать его нельзя. Напишите нам в «Просьбы и предложения».",
  "Only a piece waiting for the editors can be taken back.": "Отозвать можно только бок, который ждёт редакцию.",
  "A piece sent from My page goes out with its Boks Series: accept it into work, make the series and send it to the author to publish.": "Бок с «Моей страницы» выходит со своей Boks Series: примите его в работу, соберите серию и отправьте автору, чтобы он опубликовал.",
  "Only a piece sent from My page and waiting for the editors can be accepted into work.": "Принять в работу можно только бок, отправленный с «Моей страницы» и ждущий редакцию.",
  "This piece has no reading of its text by the author: return it for a recording.": "У бока нет чтения автора для этого текста: верните его за записью.",
  "This piece is not in work for its Boks Series.": "Этот бок не в работе над Boks Series.",
  "That is not a recorder draft.": "Это не черновик из «Записи Series».",
  "Paste the link-only token of the finished Series.": "Вставьте ссылку-токен готовой серии.",
  "Add the cover first: the bok goes out with the editors' cover.": "Сначала добавьте обложку: бок выходит с обложкой редакции.",
  "The author has no page to send the series to.": "У автора нет страницы, куда отправить серию.",
  "Only the boks editors make a Series from an author's piece.": "Серию из бока автора собирает только редакция boks.",
  "The piece has no reading by its author.": "У бока нет чтения автора.",
  "The author's recording is not on this server.": "Записи автора нет на этом сервере.",
  // The Workshop (`20261122220000_boks_workshop.sql`, `lib/boks/author-desk/server-rules.ts`).
  "The Workshop is open to authors the editors invited.": "Мастерская открыта авторам, которых пригласила редакция.",
  // The author contract online (`20261123100000_boks_author_agreements.sql`).
  "Accept the offer and the consents first.": "Сначала примите договор-оферту и оба согласия.",
  "Write your full name as in your passport.": "Впишите фамилию, имя и отчество, как в паспорте.",
  "The name is too long.": "Слишком длинное имя.",
  "The terms are not published yet.": "Условия ещё не опубликованы. Напишите редакции.",
  "The terms have changed since the page opened. Reload it and read them again.": "Пока страница была открыта, условия обновились. Обновите страницу и прочитайте их ещё раз.",
  "You already have a contract with boks.": "У вас уже есть договор с Boks.",
  "You have no contract waiting for payment.": "У вас нет договора, который ждёт оплаты.",
  "Your page opens to readers once the payment has come.": "Страница откроется читателям после оплаты: смотрите «Договор и оплата» на «Моей странице».",
  "This contract does not exist.": "Такого договора нет.",
  "This contract is not waiting for payment.": "Этот договор не ждёт оплаты.",
  "Give the day the money came.": "Укажите день, когда пришли деньги.",
  "Give the amount that came.": "Укажите сумму, которая пришла.",
  "The receipt is a link from «Мой налог».": "Чек: ссылка из «Мой налог».",
  "This contract is not marked as paid.": "Этот договор не отмечен оплаченным.",
  "Check the details: account and correspondent account 20 digits, BIC 9, INN 10 or 12, KPP 9, bank INN 10, phone +7 and 10 digits, link https://.":
    "Проверьте реквизиты: счёт и корр. счёт по 20 цифр, БИК 9, ИНН 10 или 12, КПП 9, ИНН банка 10, телефон +7 и 10 цифр, ссылка https://.",
  "Check the details: account and correspondent account 20 digits, BIC 9, INN 10 or 12, phone +7 and 10 digits, link https://.": "Проверьте реквизиты: счёт и корр. счёт по 20 цифр, БИК 9, ИНН 10 или 12, телефон +7 и 10 цифр, ссылка с https://.",
  "Choose the plan.": "Выберите тариф.",
  "Write the author's full name.": "Впишите ФИО автора полностью.",
  // The way in (`20261123180000_boks_author_start_path.sql`).
  "The author has not paid yet: Series work starts after the payment is marked in «Договоры авторов».": "Автор ещё не оплатил: Series начинаем после отметки «Оплата получена» в «Договорах авторов».",
  "This text does not exist.": "Такого текста нет.",
  "Texts for the cabinet are for an author's page.": "Тексты для кабинета бывают только у страницы автора.",
  "Paste the text.": "Вставьте текст.",
  "The text is longer than 20 000 characters.": "Текст длиннее 20 000 знаков.",
  "Poem or prose?": "Стихи или проза?",
  "Ours or paid?": "Наш автор или платный?",
  "From 1 to 15 minutes.": "От 1 до 15 минут.",
  "A paid author needs a contract on a paid tariff: the author has none yet.": "Платному автору нужен договор по платному тарифу, а у этого автора его пока нет.",
  "The author has this text already: they change it in the cabinet.": "Текст уже у автора: менять его теперь может только он, в кабинете.",
  "The author has sent this piece on: the recording is theirs to change now.": "Автор уже отдал этот текст в работу: запись теперь меняет только он.",
  // Links to the author's posts (`20261122240000_boks_share_links.sql`).
  "Links are sent for your own published Series.": "Ссылку можно прислать только к своей опубликованной серии.",
  "The link is too long.": "Ссылка слишком длинная.",
  "This does not look like a link to a post.": "Это не похоже на ссылку на пост. Скопируйте адрес поста целиком.",
  "Send the link to your own post about the Series, not the Series itself.": "Нужна ссылка на ваш пост в соцсети, а не на саму серию.",
  "Ten links for one Series is the most.": "К одной серии можно прислать не больше десяти ссылок.",
  "Thirty links a day is the most. Try again tomorrow.": "Не больше тридцати ссылок в день. Попробуйте завтра.",
  "Say what to change.": "Скажите, что изменить.",
  "A piece is a poem or prose.": "Бок бывает стихами или прозой.",
  "Shelved is yes or no.": "«Отложено» бывает только да или нет.",
  "This piece is with the editors: take it back first, then put it aside.": "Бок у редакции: сначала отзовите его, потом отложите.",
  "The editors are already making the Boks Series for this piece; it cannot be put aside now.": "Редакция уже готовит Boks Series для этого бока, поэтому отложить его сейчас нельзя.",
  "A published bok is not put aside; hide it from My page instead.": "Опубликованный бок не откладывают; его можно скрыть на «Моей странице».",
  "Notes must be an object.": "Заметки должны быть набором полей.",
  "The notes are longer than 64 KB.": "Заметки больше 64 КБ.",
  "The notes have too many parts.": "В заметках слишком много частей.",
  "A list in the notes holds at most 200 entries.": "В списке заметок не больше 200 пунктов.",
  "The notes are nested too deep.": "Заметки слишком глубоко вложены.",
  "A note is longer than 2000 characters.": "Заметка длиннее 2000 знаков.",
  "Say the order.": "Укажите порядок.",
  "At most 200 pieces in the queue.": "В очереди не больше 200 боков.",
  "A piece appears twice in the order.": "Бок указан в очереди дважды.",
  "Boks Series are made by the boks team for now. Send your text with your voice from My page.": "Boks Series пока делает команда boks. Отправьте текст со своим голосом с «Моей страницы».",
  "A bok goes out with a picture: draw one or upload your own.": "Бок выходит с картинкой: нарисуйте её или загрузите свою.",
  "This piece is not yours or no longer exists.": "Этот бок не ваш или его больше нет.",
  "Only your own draft can be deleted here.": "Удалить здесь можно только свой черновик.",
  "Paste the text first: the picture is drawn from it.": "Сначала вставьте текст: картинку рисуем по нему.",
  "Pictures cannot be drawn right now.": "Сейчас картинки не рисуются. Загрузите свою или попробуйте позже.",
  "Sign in again.": "Войдите ещё раз.",
  // Writing and reporting a bok.
  "A bok must fit inside 15 minutes.": "Бок должен укладываться в 15 минут.",
  "Confirm you hold the rights to publish this bok.": "Подтвердите, что у вас есть права на публикацию этого бока.",
  "Only a refused bok of your own can be revised.": "Исправить можно только свой отклонённый бок.",
  "You have already submitted this exact text.": "Вы уже отправляли ровно этот текст - он на проверке или опубликован.",
  "Only your own text that is waiting, refused or published can be withdrawn.":
    "Снять можно только свой текст, который ждёт проверки, отклонён или опубликован.",
  "Only your own withdrawn text can be returned.": "Вернуть можно только свой снятый текст.",
  "Withdraw the text first; only a withdrawn text of your own can be deleted.":
    "Сначала снимите текст: удалить можно только свой снятый текст.",
  "Type the title exactly to confirm deletion.": "Для удаления введите название точно.",
  "The name on your page can be at most 60 characters, without < or >.":
    "Имя на странице - не больше 60 символов, без < и >.",
  "Your page was changed in another tab. Reload to see the latest version.":
    "Страницу изменили в другой вкладке. Обновите страницу, чтобы увидеть последнюю версию.",
  "This photo could not be read. Choose another one.": "Не получилось прочитать фотографию. Выберите другую.",
  "Sign in required to report a bok.": "Войдите, чтобы пожаловаться на бок.",
  "Sign in required to submit a bok.": "Войдите, чтобы отправить бок.",
  "Story text is required.": "Нужен текст.",
  "Text is required.": "Нужен текст.",
  "Title is required.": "Нужно название.",
  "The text needs at least one line with words in it.": "В тексте должна быть хотя бы одна строка со словами.",
  "Say what is wrong in a sentence or two, so an admin can act on it.":
    "Опишите проблему в одном-двух предложениях, чтобы администратор мог разобраться.",
  "That bok does not exist.": "Такого бока нет.",
  "That boks is not available.": "Этот бок недоступен.",
  "No published bok has that id.": "Нет опубликованного бока с таким id.",
  "That is not a bok id or a bok link.": "Это не id бока и не ссылка на бок.",
  // Author pages prepared in Studio (20261114100000).
  "That nickname is already taken.": "Этот никнейм уже занят.",
  "This page does not exist.": "Такой страницы нет.",
  "This page is not available.": "Эта страница недоступна.",
  "This page was changed in another tab. Reload to see the latest version.":
    "Страницу изменили в другой вкладке. Обновите, чтобы увидеть последнюю версию.",
  "The name on the page is required: at most 60 characters, without < or >.":
    "Нужно имя на странице: не больше 60 символов, без < и >.",
  "The page address takes 3 to 24 English letters, digits or _, starting with a letter.":
    "Адрес страницы - от 3 до 24 латинских букв, цифр или _, начинается с буквы.",
  "An editorial page needs its own address.": "У страницы редакции должен быть свой адрес.",
  "A work is a text or a Series.": "Произведение - это текст или Series.",
  "Only a published bok can be attached.": "Привязать можно только опубликованный бок.",
  "This bok belongs to another account.": "Этот бок принадлежит другому аккаунту.",
  "A Series version is attached to a published bok.": "Series привязывается к опубликованному боку.",
  "An editorial page shows boks already in the catalogue: attach one.":
    "Страница редакции показывает боки из каталога: привяжите бок.",
  "The text is required.": "Нужен текст.",
  "The title is required, at most 200 characters.": "Нужно название, не больше 200 символов.",
  "This work does not exist.": "Такого произведения нет.",
  "A published work is changed through its bok; withdraw it first.":
    "Опубликованное произведение меняется через его бок; сначала снимите его.",
  "A work is marked ready, or back in preparation.": "Произведение можно отметить готовым или вернуть в подготовку.",
  "This work cannot change state now.": "Сейчас нельзя изменить состояние этого произведения.",
  "Say what was checked: text, format, files and rights.": "Укажите, что проверено: текст, формат, файлы и права.",
  "A published work is withdrawn, not removed.": "Опубликованное произведение снимают, а не удаляют.",
  "An editorial page is not handed over: the team publishes it.":
    "Страницу редакции не передают автору: её публикует команда.",
  "The author already has this page.": "Эта страница уже у автора.",
  "Enter the author's email address.": "Введите почту автора.",
  "This invitation cannot be revoked.": "Это приглашение нельзя отозвать.",
  "Sign in with the invited email first.": "Сначала войдите с почты, на которую пришло приглашение.",
  "This work is not available.": "Это произведение недоступно.",
  "Changes are asked for before a work is published.": "Правки можно попросить до публикации.",
  "Say briefly what to change (up to 1000 characters).": "Коротко напишите, что изменить (до 1000 символов).",
  "Too many works to order at once.": "Слишком много произведений для одного порядка.",
  "The order was changed in another tab. Reload to see the latest order.":
    "Порядок изменили в другой вкладке. Обновите, чтобы увидеть последний.",
  "Unknown item in the order.": "В порядке есть незнакомое произведение.",
  "Choose the works to publish.": "Выберите произведения для публикации.",
  "A chosen work is no longer on this page.": "Выбранного произведения больше нет на странице.",
  "A work changed after you opened the preview. Look at it again before publishing.":
    "Произведение изменилось после предпросмотра. Посмотрите его снова перед публикацией.",
  "You have no prepared page.": "У вас нет подготовленной страницы.",
  "A request id is required.": "Нужен идентификатор запроса.",
  "This request belongs to another publication.": "Этот запрос относится к другой публикации.",
  "Accept the publication terms first.": "Сначала примите условия публикации.",
  "Your page opens together with its first works.": "Страница открывается вместе с первыми произведениями.",
  "Choose what to publish.": "Выберите, что опубликовать.",
  "Only an editorial page is published from Studio.": "Из студии публикуется только страница редакции.",
  "State the basis of the rights and the source of the texts, and confirm the rights to the materials.":
    "Укажите основание прав и источник текстов и подтвердите права на материалы.",
  "Only a published work is taken down.": "Снять можно только опубликованное произведение.",
  "Withdraw this text from your texts.": "Снимите этот текст в разделе «Мои тексты».",
  "An editorial page is published or taken down.": "Страницу редакции публикуют или снимают.",
  "This page cannot change state now.": "Сейчас нельзя изменить состояние этой страницы.",
  "That page is not available.": "Эта страница недоступна.",
  // Studies (`/study/<key>`).
  "A boks session is required.": "Нужна сессия boks. Обновите страницу.",
  "Not a participant of this study.": "Вы не участник этого исследования.",
  "There is no such fragment.": "Такого фрагмента нет.",
  "There is no such study.": "Такого исследования нет.",
  "This participant has already answered everything.": "Вы уже ответили на все вопросы.",
  "This study is not running.": "Это исследование сейчас не проводится.",
  // Studio (admin) refusals.
  "Admin access required.": "Нужны права администратора.",
  "Admins cannot remove their own admin access.": "Администратор не может снять права с себя.",
  "Admins cannot suspend their own account.": "Администратор не может заблокировать свой аккаунт.",
  "At least one active admin must remain.": "Должен остаться хотя бы один активный администратор.",
  "At least one admin must remain.": "Должен остаться хотя бы один администратор.",
  "Anonymous users cannot become admins.": "Гость не может стать администратором.",
  "Revoke admin access before deleting this account.": "Сначала снимите права администратора, потом удаляйте аккаунт.",
  "Revoke admin access before suspending this account.": "Сначала снимите права администратора, потом блокируйте аккаунт.",
  "Unban this account before granting admin access.": "Сначала разблокируйте аккаунт, потом выдавайте права администратора.",
  "Give the user a reason for the suspension.": "Укажите причину блокировки.",
  "Rejection reason is required.": "Укажите причину отказа.",
  "Say why the bok is being taken down. The author sees it.": "Объясните, почему бок снимается. Автор это увидит.",
  "Bok is not available for review.": "Этот бок недоступен для проверки.",
  "Boks does not exist.": "Такого бока нет.",
  "Boks does not exist or is already deleted.": "Такого бока нет, или он уже удалён.",
  "Only a deleted boks can be restored.": "Восстановить можно только удалённый бок.",
  "Only a deleted boks can be permanently deleted.": "Удалить навсегда можно только удалённый бок.",
  "Type the boks title exactly to confirm permanent deletion.": "Для окончательного удаления введите название бока точно.",
  "Type the user nickname exactly to confirm deletion.": "Для удаления введите никнейм пользователя точно.",
  "Confirm publishing rights before restoring this boks.": "Перед восстановлением подтвердите права на публикацию.",
  "Confirm the rights for this batch before importing it.": "Перед импортом подтвердите права на эту партию.",
  "The publishing rights for this boks are not confirmed. Check them in the Rights tab first.":
    "Права на публикацию этого бока не подтверждены. Сначала проверьте их во вкладке «Права».",
  "That report is not open.": "Эта жалоба уже закрыта.",
  "User does not exist.": "Такого пользователя нет.",
  "At least one arm must receive traffic.": "Хотя бы один вариант должен получать трафик.",
  "At least one experiment arm is required.": "Нужен хотя бы один вариант эксперимента.",
  "Give the link a name - who it is for.": "Дайте ссылке имя: для кого она.",
  "Keep the name under 120 characters.": "Имя должно быть короче 120 символов.",
  "No link has that code.": "Нет ссылки с таким кодом.",
  "Could not find a free code; try again.": "Не удалось подобрать свободный код, попробуйте ещё раз.",
  "A code is 1-40 lowercase latin letters, digits and dashes, not starting or ending with a dash.":
    "Код: от 1 до 40 строчных латинских букв, цифр и дефисов, без дефиса в начале и в конце.",
  // Sign-in explanations (`lib/boks/supabase-client.ts`).
  "That code did not work. Check the newest email, or send a new one - asking for a new code stops the old one working.":
    "Код не подошёл. Проверьте самое новое письмо или запросите код ещё раз - новый код отменяет старый.",
  "Too many tries just now. Wait a minute and use the code from the newest email.":
    "Слишком много попыток. Подождите минуту и введите код из самого нового письма.",
  "Could not sign you in with that code.": "Не удалось войти с этим кодом.",
  "boks could not send the email right now. Try again in a few minutes.":
    "boks не смог отправить письмо. Попробуйте через несколько минут.",
  "Too many sign-in emails were requested just now. Try again in a few minutes.":
    "Слишком много писем для входа за короткое время. Попробуйте через несколько минут.",
  "This email could not be signed in.": "С этим email войти не удалось.",
  "This email already has an account. Sign in instead.": "У этого email уже есть аккаунт. Просто войдите.",
  "This sign-in link has expired or was already used. Request a new one - only the newest link works.":
    "Ссылка для входа устарела или уже использована. Запросите новую - работает только самая свежая.",
  "Could not create this account by email link. Try again in a minute.":
    "Не удалось создать аккаунт по ссылке из письма. Попробуйте через минуту.",
  "Could not send the boks email link.": "Не удалось отправить письмо от boks.",
  // An author's printed books (`20261212200000_boks_author_books.sql`).
  "Books are added to an author page: publish a bok first.": "Книги добавляются на страницу автора: сначала опубликуйте бок.",
  "A book needs its title.": "Укажите название книги.",
  "A book needs its cover.": "Добавьте обложку книги.",
  "The title is longer than 160 characters.": "Название длиннее 160 символов.",
  "The description is longer than 6000 characters.": "Описание длиннее 6000 символов.",
  "The quotation is longer than 1000 characters.": "Цитата длиннее 1000 символов.",
  "The quotation's link is not a web address.": "Ссылка на источник цитаты должна быть веб-адресом.",
  "At most five shops for a book.": "Не больше пяти магазинов для одной книги.",
  "At most 80 boks in a book.": "Не больше 80 боков в одной книге.",
  "The cover could not be read.": "Не удалось прочитать обложку.",
  "The cover must be between 1 KB and 1.5 MB.": "Обложка должна весить от 1 КБ до 1,5 МБ.",
  "The cover's size is not that of a book.": "Размер обложки не похож на книжный.",
  "This book is not on this page.": "Этой книги нет на вашей странице.",
  "A page holds at most 60 books.": "На странице может быть не больше 60 книг.",
  "A shop link must be a secure web address (https://).": "Ссылка на магазин должна начинаться с https://.",
  "Only boks published on this page can be listed in its book.": "В книге можно отметить только боки, опубликованные на вашей странице.",
  "Unknown book.": "Такой книги нет.",
  "Unknown bok in the book.": "В книге отмечен неизвестный бок.",
  "The list of books changed in another tab. Reload to see it.": "Список книг изменился в другой вкладке. Обновите страницу.",
  // The визитка (20261217100000_boks_author_cards.sql).
  "Unknown link.": "Неизвестная ссылка.",
  "Unknown kind of link.": "Неизвестный вид ссылки.",
  "Unknown kind.": "Неизвестный вид записи.",
  "This is not a web address.": "Это не адрес в интернете.",
  "The name is longer than 60 characters.": "Название длиннее 60 знаков.",
  "This link is already on the card.": "Эта ссылка уже есть на визитке.",
  "This link was removed in another tab. Reload to see the card.": "Эту ссылку удалили в другой вкладке. Обновите страницу.",
  "This link changed in another tab. Reload to see it.": "Эту ссылку изменили в другой вкладке. Обновите страницу.",
  "A card holds at most 12 links.": "На визитке помещается не больше 12 ссылок.",
  "Unknown material.": "Неизвестный материал.",
  "The date could not be read.": "Не удалось прочитать дату.",
  "A material needs its title.": "У материала должно быть название.",
  "The title is longer than 220 characters.": "Название длиннее 220 знаков.",
  "A field is longer than it may be.": "Одно из полей слишком длинное.",
  "At most eight more links for a material.": "Не больше восьми дополнительных ссылок.",
  "A link's name is longer than 80 characters.": "Название ссылки длиннее 80 знаков.",
  "The cover must be a JPEG or WebP picture under 400 KB.": "Обложка должна быть в JPEG или WebP, до 400 КБ.",
  "This link is already among the materials.": "Эта ссылка уже есть в материалах.",
  "This material was removed in another tab. Reload to see the card.": "Этот материал удалили в другой вкладке. Обновите страницу.",
  "This material changed in another tab. Reload to see it.": "Этот материал изменили в другой вкладке. Обновите страницу.",
  "A card holds at most 300 materials.": "На визитке помещается не больше 300 материалов.",
  "At most three materials are shown on the card.": "На визитке можно показать не больше трёх материалов.",
  "At most 200 links at once.": "Не больше 200 ссылок за раз.",
  "This link can no longer be restored.": "Эту ссылку уже не вернуть.",
  "This material can no longer be restored.": "Этот материал уже не вернуть.",
  "The card changed in another tab. Reload to see it.": "Визитку изменили в другой вкладке. Обновите страницу.",
};

const russianPatterns: [RegExp, (...groups: string[]) => string][] = [
  [/^«(.+)» has no cover yet: the editors add it before sending the series\.$/, (title) => `У «${title}» ещё нет обложки: редакция добавляет её до того, как отправить серию.`],
  [/^Only pieces sent to the editors are put in order: «(.+)» is not sent\.$/, (title) => `В очередь ставятся только отправленные в редакцию боки: «${title}» не отправлен.`],
  [/^At most (\d+) takes\. Delete one first\.$/, (n) => `Не больше ${n} дублей. Сначала удалите один.`],
  [/^At most (\d+) takes for one piece\. Choose among the ones you have\.$/, (n) => `Не больше ${n} дублей на один бок. Выберите из тех, что есть.`],
  [/^A nickname needs at least (\d+) characters\.$/, (n) => `В никнейме должно быть не меньше ${n} символов.`],
  [/^A nickname can be at most (\d+) characters\.$/, (n) => `В никнейме может быть не больше ${n} символов.`],
  [/^No account holds the nickname @(\S+)\.$/, (h) => `Нет аккаунта с никнеймом @${h}.`],
  [
    /^A bok must fit inside 15 minutes\. This one is (\d+) characters; the limit is (\d+)\.$/,
    (n, max) => `Бок должен укладываться в 15 минут. В этом тексте ${n} символов, а можно не больше ${max}.`,
  ],
  // The short format (`20261202140000_boks_short_format.sql`).
  [
    /^The text reads longer than (\d+) minutes\. Send a passage, or ask the editors for a longer edition\.$/,
    (n) => `Текст читается дольше ${n} минут. Отправьте фрагмент или попросите редакцию о выпуске длиннее.`,
  ],
  [
    /^The recording is longer than (\d+) minutes\. Read a passage, or ask the editors for a longer edition\.$/,
    (n) => `Запись длиннее ${n} минут. Прочитайте фрагмент или попросите редакцию о выпуске длиннее.`,
  ],
  [/^The address @(\S+) is already taken\.$/, (h) => `Адрес @${h} уже занят.`],
  [/^The address @(\S+) is reserved for the platform\.$/, (h) => `@${h} — служебное имя платформы, выберите другой адрес.`],
  [/^«(.+)» is not ready to publish\.$/, (title) => `«${title}» ещё не готово к публикации.`],
  [/^«(.+)»: the bok it belongs to is not published\.$/, (title) => `«${title}»: бок, к которому оно относится, не опубликован.`],
  [/^«(.+)» belongs to another account\.$/, (title) => `«${title}» принадлежит другому аккаунту.`],
];

/** A reader-facing English sentence in the interface language, when we know it. */
export function localizeBoksMessage(message: string, language: UiLanguage = pageLanguage()) {
  if (language !== "ru") return message;
  const exact = russianSentences[message.trim()];
  if (exact) return exact;
  for (const [pattern, render] of russianPatterns) {
    const match = message.trim().match(pattern);
    if (match) return render(...match.slice(1));
  }
  return message;
}

/**
 * `fallback` is used when the failure carries no message, or one only a
 * developer should read. It should say which action failed, since the message
 * it replaces would have been the only clue. It is already in `language` (the
 * page's interface language unless a caller says otherwise); a message that
 * passes through is translated when the sentence is known.
 */
export function readableBoksError(error: unknown, fallback: string, language: UiLanguage = pageLanguage()) {
  const message = messageOf(error).trim();
  return isReadableBoksError(message) ? localizeBoksMessage(message, language) : fallback;
}
