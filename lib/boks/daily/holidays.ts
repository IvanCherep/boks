/**
 * The day's holiday in the daily letter. Written by hand: international days
 * (UN, UNESCO) for everyone, Russian ones (`ru: true`) only for the Russian
 * interface. A day with nothing here shows no holiday; better none than an
 * invented one. Literary days come first when a date has two.
 *
 * `note` is one sentence the letter prints under the title.
 */
export type Holiday = {
  title: { ru: string; en: string };
  note: { ru: string; en: string };
  /** Only on the Russian interface. */
  ru?: boolean;
};

type Fixed = Holiday & { date: string };
type Floating = Holiday & { rule: { month: number; weekday: number; nth: number } | { easter: number } };

export const fixedHolidays: readonly Fixed[] = [
  { date: "01-01", title: { ru: "Новый год", en: "New Year's Day" }, note: { ru: "Первая страница года. Пусть она будет медленной.", en: "The first page of the year. Let it be a slow one." } },
  { date: "01-07", ru: true, title: { ru: "Рождество Христово", en: "Orthodox Christmas" }, note: { ru: "Православное Рождество: тихий праздник, свечи и долгие разговоры.", en: "Orthodox Christmas: candles and long conversations." } },
  { date: "01-13", ru: true, title: { ru: "День российской печати", en: "Russian Press Day" }, note: { ru: "В этот день в 1703 году вышел первый номер «Ведомостей».", en: "The first issue of Vedomosti came out on this day in 1703." } },
  { date: "01-14", ru: true, title: { ru: "Старый Новый год", en: "Old New Year" }, note: { ru: "Новый год по старому стилю: второй шанс на загаданное.", en: "New Year by the old calendar: a second chance for wishes." } },
  { date: "01-19", ru: true, title: { ru: "Крещение Господне", en: "Epiphany" }, note: { ru: "Крещенские морозы, прорубь и вода, которая считается святой.", en: "Epiphany frosts and blessed water." } },
  { date: "01-25", ru: true, title: { ru: "Татьянин день", en: "Tatiana Day" }, note: { ru: "День российского студенчества: в 1755 году в этот день основан Московский университет.", en: "Russian Students' Day: Moscow University was founded on this day in 1755." } },
  { date: "01-27", ru: true, title: { ru: "День снятия блокады Ленинграда", en: "Siege of Leningrad lifted" }, note: { ru: "27 января 1944 года блокада была полностью снята после 872 дней.", en: "On 27 January 1944 the 872-day siege was fully lifted." } },
  { date: "02-08", ru: true, title: { ru: "День российской науки", en: "Russian Science Day" }, note: { ru: "В этот день в 1724 году основана Российская академия наук.", en: "The Russian Academy of Sciences was founded on this day in 1724." } },
  { date: "02-14", title: { ru: "Международный день книгодарения", en: "International Book Giving Day" }, note: { ru: "А ещё День святого Валентина. Подарите книгу тому, кого любите.", en: "Also Valentine's Day. Give a book to someone you love." } },
  { date: "02-21", title: { ru: "Международный день родного языка", en: "International Mother Language Day" }, note: { ru: "ЮНЕСКО отмечает его с 2000 года: на каком языке вам снятся сны?", en: "Marked by UNESCO since 2000. Which language do you dream in?" } },
  { date: "02-23", ru: true, title: { ru: "День защитника Отечества", en: "Defender of the Fatherland Day" }, note: { ru: "Праздник тех, кто защищает.", en: "A day for those who protect." } },
  { date: "03-01", ru: true, title: { ru: "День кошек", en: "Cat Day" }, note: { ru: "Кошки были у Ахматовой, Бродского и Хемингуэя. Совпадение?", en: "Akhmatova, Brodsky and Hemingway all kept cats. Coincidence?" } },
  { date: "03-03", title: { ru: "Всемирный день писателя", en: "World Writers' Day" }, note: { ru: "Учреждён ПЕН-клубом: день тех, кто пишет, и тех, кто ещё не решился.", en: "Set by PEN International: a day for those who write and those who haven't dared yet." } },
  { date: "03-08", title: { ru: "Международный женский день", en: "International Women's Day" }, note: { ru: "С праздником! Цветаева, Ахматова, Ахмадулина, Шимборская: им тоже.", en: "Happy Women's Day, to Tsvetaeva, Akhmatova, Szymborska and you." } },
  { date: "03-20", title: { ru: "Международный день счастья", en: "International Day of Happiness" }, note: { ru: "ООН отмечает его с 2013 года. Счастье бывает и в пятнадцати минутах чтения.", en: "Marked by the UN since 2013. Fifteen minutes of reading count too." } },
  { date: "03-21", title: { ru: "Всемирный день поэзии", en: "World Poetry Day" }, note: { ru: "ЮНЕСКО учредило его в 1999 году. Сегодня наш праздник.", en: "Set by UNESCO in 1999. Today is our day." } },
  { date: "03-27", title: { ru: "Всемирный день театра", en: "World Theatre Day" }, note: { ru: "Отмечается с 1962 года. Стихи ведь тоже звучат со сцены.", en: "Marked since 1962. Poems are performed too." } },
  { date: "04-01", title: { ru: "День смеха", en: "April Fools' Day" }, note: { ru: "Не верьте сегодня никому. Кроме стихов.", en: "Trust no one today. Except poems." } },
  { date: "04-02", title: { ru: "Международный день детской книги", en: "International Children's Book Day" }, note: { ru: "В день рождения Ганса Христиана Андерсена.", en: "On Hans Christian Andersen's birthday." } },
  { date: "04-12", ru: true, title: { ru: "День космонавтики", en: "Cosmonautics Day" }, note: { ru: "12 апреля 1961 года Юрий Гагарин облетел Землю за 108 минут.", en: "On 12 April 1961 Yuri Gagarin circled the Earth in 108 minutes." } },
  { date: "04-18", title: { ru: "Международный день памятников", en: "International Day for Monuments and Sites" }, note: { ru: "«Я памятник себе воздвиг нерукотворный…»", en: "Exegi monumentum: some monuments are made of words." } },
  { date: "04-22", title: { ru: "Международный день Матери-Земли", en: "International Mother Earth Day" }, note: { ru: "День Земли: выйдите сегодня на улицу хотя бы на пятнадцать минут.", en: "Earth Day: go outside, even for fifteen minutes." } },
  { date: "04-23", title: { ru: "Всемирный день книги и авторского права", en: "World Book and Copyright Day" }, note: { ru: "Дата памяти Шекспира и Сервантеса. Праздник всех, кто пишет и читает.", en: "The day Shakespeare and Cervantes are remembered. For all who write and read." } },
  { date: "04-29", title: { ru: "Международный день танца", en: "International Dance Day" }, note: { ru: "В ритме есть и у стихов, и у танца.", en: "Poems and dance share a rhythm." } },
  { date: "05-01", ru: true, title: { ru: "Праздник Весны и Труда", en: "Spring and Labour Day" }, note: { ru: "Первомай: весна, шашлыки и первая зелень.", en: "May Day: spring and first leaves." } },
  { date: "05-03", title: { ru: "Всемирный день свободы печати", en: "World Press Freedom Day" }, note: { ru: "Провозглашён ООН в 1993 году.", en: "Proclaimed by the UN in 1993." } },
  { date: "05-07", ru: true, title: { ru: "День радио", en: "Radio Day" }, note: { ru: "В 1895 году Александр Попов показал свой радиоприёмник.", en: "In 1895 Alexander Popov demonstrated his radio receiver." } },
  { date: "05-09", ru: true, title: { ru: "День Победы", en: "Victory Day" }, note: { ru: "Помним. «Жди меня, и я вернусь…»", en: "We remember." } },
  { date: "05-15", title: { ru: "Международный день семей", en: "International Day of Families" }, note: { ru: "Почитайте сегодня вслух кому-то из своих.", en: "Read aloud to someone in your family today." } },
  { date: "05-18", title: { ru: "Международный день музеев", en: "International Museum Day" }, note: { ru: "А вечером, возможно, Ночь музеев.", en: "Many museums stay open late around today." } },
  { date: "05-24", ru: true, title: { ru: "День славянской письменности и культуры", en: "Day of Slavic Literature and Culture" }, note: { ru: "День памяти Кирилла и Мефодия, создателей славянской азбуки.", en: "In memory of Cyril and Methodius, who made the Slavic alphabet." } },
  { date: "05-27", ru: true, title: { ru: "Общероссийский день библиотек", en: "Russian Library Day" }, note: { ru: "В 1795 году основана Императорская публичная библиотека.", en: "The Imperial Public Library was founded on this day in 1795." } },
  { date: "06-01", title: { ru: "Международный день защиты детей", en: "International Children's Day" }, note: { ru: "Первый день лета и детских стихов.", en: "The first day of summer and of children's verse." } },
  { date: "06-05", title: { ru: "Всемирный день окружающей среды", en: "World Environment Day" }, note: { ru: "ООН отмечает его с 1974 года.", en: "Marked by the UN since 1974." } },
  { date: "06-06", ru: true, title: { ru: "Пушкинский день, День русского языка", en: "Russian Language Day" }, note: { ru: "В день рождения Александра Пушкина, 6 июня 1799 года.", en: "On Alexander Pushkin's birthday, 6 June 1799." } },
  { date: "06-12", ru: true, title: { ru: "День России", en: "Russia Day" }, note: { ru: "Государственный праздник с 1992 года.", en: "A national holiday since 1992." } },
  { date: "06-22", ru: true, title: { ru: "День памяти и скорби", en: "Day of Remembrance and Sorrow" }, note: { ru: "22 июня 1941 года началась Великая Отечественная война.", en: "On 22 June 1941 the war came to the USSR." } },
  { date: "06-27", ru: true, title: { ru: "День молодёжи", en: "Youth Day" }, note: { ru: "Молодость: лучшее время, чтобы писать стихи. Вторая лучшая: сейчас.", en: "Youth: the best time to write poems. The second best: now." } },
  { date: "07-08", ru: true, title: { ru: "День семьи, любви и верности", en: "Day of Family, Love and Fidelity" }, note: { ru: "День памяти Петра и Февронии Муромских.", en: "In memory of Peter and Fevronia of Murom." } },
  { date: "07-28", ru: true, title: { ru: "День Крещения Руси", en: "Day of the Baptism of Rus'" }, note: { ru: "День памяти князя Владимира.", en: "In memory of Prince Vladimir." } },
  { date: "07-30", title: { ru: "Международный день дружбы", en: "International Day of Friendship" }, note: { ru: "Пошлите другу строку. Можно прямо из бока.", en: "Send a friend a line. Straight from a bok." } },
  { date: "08-12", title: { ru: "Международный день молодёжи", en: "International Youth Day" }, note: { ru: "Провозглашён ООН в 1999 году.", en: "Proclaimed by the UN in 1999." } },
  { date: "08-19", ru: true, title: { ru: "Яблочный Спас", en: "Apple Feast of the Saviour" }, note: { ru: "Преображение Господне: «Как обычно, шестого августа по-старому…»", en: "The Transfiguration, sung by Pasternak in «August»." } },
  { date: "08-22", ru: true, title: { ru: "День Государственного флага", en: "National Flag Day" }, note: { ru: "Праздник отмечается с 1994 года.", en: "Marked since 1994." } },
  { date: "09-01", ru: true, title: { ru: "День знаний", en: "Knowledge Day" }, note: { ru: "Первое сентября: банты, букеты и новые тетради.", en: "First of September: the school year begins." } },
  { date: "09-08", title: { ru: "Международный день грамотности", en: "International Literacy Day" }, note: { ru: "ЮНЕСКО отмечает его с 1967 года.", en: "Marked by UNESCO since 1967." } },
  { date: "09-21", title: { ru: "Международный день мира", en: "International Day of Peace" }, note: { ru: "День прекращения огня и ненасилия по решению ООН.", en: "A UN day of ceasefire and non-violence." } },
  { date: "09-30", title: { ru: "Международный день переводчика", en: "International Translation Day" }, note: { ru: "День памяти Иеронима Стридонского. Спасибо тем, кто дарит нам чужие стихи.", en: "St Jerome's day. Thanks to those who bring us poems from other languages." } },
  { date: "10-01", title: { ru: "Международный день музыки", en: "International Music Day" }, note: { ru: "Учреждён по инициативе Дмитрия Шостаковича в 1975 году.", en: "Started at Dmitri Shostakovich's suggestion in 1975." } },
  { date: "10-05", title: { ru: "День учителя", en: "World Teachers' Day" }, note: { ru: "Вспомните учителя, который дал вам первую любимую книгу.", en: "Remember the teacher who gave you your first favourite book." } },
  { date: "10-14", ru: true, title: { ru: "Покров Пресвятой Богородицы", en: "Feast of the Intercession" }, note: { ru: "По народной примете, с Покрова начинается настоящая осень.", en: "Folk belief says true autumn starts today." } },
  { date: "11-04", ru: true, title: { ru: "День народного единства", en: "Unity Day" }, note: { ru: "В память об освобождении Москвы в 1612 году.", en: "In memory of the liberation of Moscow in 1612." } },
  { date: "11-13", title: { ru: "Всемирный день доброты", en: "World Kindness Day" }, note: { ru: "Напишите автору тёплый комментарий. Он прочтёт.", en: "Leave an author a kind comment. They will read it." } },
  { date: "11-16", title: { ru: "Международный день толерантности", en: "International Day for Tolerance" }, note: { ru: "Провозглашён ЮНЕСКО в 1995 году.", en: "Proclaimed by UNESCO in 1995." } },
  { date: "11-21", title: { ru: "Всемирный день приветствий", en: "World Hello Day" }, note: { ru: "Поздоровайтесь сегодня хотя бы с десятью людьми.", en: "Say hello to at least ten people today." } },
  { date: "11-22", ru: true, title: { ru: "День словаря", en: "Dictionary Day" }, note: { ru: "В день рождения Владимира Даля, автора «Толкового словаря живого великорусского языка».", en: "On the birthday of Vladimir Dahl, author of the great Russian dictionary." } },
  { date: "12-03", ru: true, title: { ru: "День Неизвестного солдата", en: "Day of the Unknown Soldier" }, note: { ru: "В 1966 году прах Неизвестного солдата перенесли к Кремлёвской стене.", en: "In 1966 the Unknown Soldier was laid to rest by the Kremlin wall." } },
  { date: "12-05", title: { ru: "Международный день добровольцев", en: "International Volunteer Day" }, note: { ru: "День тех, кто помогает просто так. В России его называют Днём волонтёра.", en: "A day for those who help for nothing in return." } },
  { date: "12-09", ru: true, title: { ru: "День Героев Отечества", en: "Heroes of the Fatherland Day" }, note: { ru: "Восходит к ордену Святого Георгия, учреждённому в 1769 году.", en: "Goes back to the Order of St George, founded in 1769." } },
  { date: "12-10", title: { ru: "День прав человека", en: "Human Rights Day" }, note: { ru: "В 1948 году принята Всеобщая декларация прав человека. А ещё сегодня вручают Нобелевские премии.", en: "The Universal Declaration of Human Rights was adopted in 1948. Nobel Prizes are presented today too." } },
  { date: "12-12", ru: true, title: { ru: "День Конституции", en: "Constitution Day" }, note: { ru: "Конституция России принята в 1993 году.", en: "Russia's constitution was adopted in 1993." } },
  { date: "12-25", title: { ru: "Рождество", en: "Christmas Day" }, note: { ru: "Католическое Рождество: в Европе сегодня праздник.", en: "Merry Christmas." } },
  { date: "12-31", title: { ru: "Канун Нового года", en: "New Year's Eve" }, note: { ru: "Последняя страница года. Что вы прочтёте под бой курантов?", en: "The last page of the year. What will you read at midnight?" } },
];

/** `nth` counts from 1; -1 is the last. `weekday` 0 is Sunday. `easter` is days from Orthodox Easter. */
export const floatingHolidays: readonly Floating[] = [
  { rule: { month: 11, weekday: 0, nth: -1 }, ru: true, title: { ru: "День матери", en: "Mother's Day" }, note: { ru: "Позвоните маме. Или прочтите ей что-нибудь.", en: "Call your mother. Or read her something." } },
  { rule: { month: 10, weekday: 0, nth: 3 }, ru: true, title: { ru: "День отца", en: "Father's Day" }, note: { ru: "Отмечается в России с 2021 года.", en: "Marked in Russia since 2021." } },
  { rule: { easter: 0 }, ru: true, title: { ru: "Пасха", en: "Orthodox Easter" }, note: { ru: "Светлое Христово Воскресение.", en: "The feast of the Resurrection." } },
  { rule: { easter: -49 }, ru: true, title: { ru: "Прощёное воскресенье", en: "Forgiveness Sunday" }, note: { ru: "Последний день Масленицы: просят прощения и прощают.", en: "The last day of Maslenitsa: a day to forgive." } },
];

/** Orthodox Easter (Gregorian date): Meeus's Julian algorithm, plus the 13 days between the calendars in 1900-2099. */
export function orthodoxEaster(year: number) {
  const a = year % 4, b = year % 7, c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  const julian = new Date(Date.UTC(year, month - 1, day));
  return new Date(julian.getTime() + 13 * 86_400_000);
}

function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  if (nth > 0) {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const offset = (weekday - first.getUTCDay() + 7) % 7;
    return new Date(Date.UTC(year, month - 1, 1 + offset + (nth - 1) * 7));
  }
  const last = new Date(Date.UTC(year, month, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month - 1, last.getUTCDate() - offset));
}

/** Every holiday of an ISO date, floating ones first (they are rarer). */
export function holidaysOn(isoDate: string): Holiday[] {
  const [year, month, day] = isoDate.split("-").map(Number);
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  const floating = floatingHolidays.filter((holiday) => {
    const rule = holiday.rule;
    const date = "easter" in rule
      ? new Date(orthodoxEaster(year).getTime() + rule.easter * 86_400_000)
      : nthWeekday(year, rule.month, rule.weekday, rule.nth);
    return iso(date) === isoDate;
  });
  const key = `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return [...floating, ...fixedHolidays.filter((holiday) => holiday.date === key)];
}
