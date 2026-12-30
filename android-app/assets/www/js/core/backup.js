window.Backup = (() => {
  const { db, save, uid, unpack } = G;
  const plain = (s) => Legacy.feedHtmlToText(String(s || '')).trim();
  const name = 'medbox_archive_v1';
  async function oldIDB() {
    if (!window.indexedDB) return null;
    if (indexedDB.databases && !(await indexedDB.databases()).some((x) => x.name === 'medbox_store'))
      return null;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('medbox_store');
      req.onupgradeneeded = () => {
        req.transaction.abort();
        resolve(null);
      };
      req.onerror = () => reject(Error('旧版数据库无法读取'));
      req.onsuccess = () => {
        const conn = req.result;
        if (!conn.objectStoreNames.contains('kv')) {
          conn.close();
          return resolve(null);
        }
        const q = conn.transaction('kv', 'readonly').objectStore('kv').get(name);
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => reject(Error('读取旧档案失败'));
        conn.close();
      };
    });
  }
  async function local() {
    const read = (k) => unpack(localStorage.getItem(k)),
      a = read(name),
      b = unpack(await oldIDB());
    if (a && b && JSON.stringify(a) !== JSON.stringify(b) && a.length && b.length)
      throw Error('旧版本地与数据库档案不一致，请从旧版导出后导入');
    await restore({
      archive: b?.length ? b : a || [],
      templates: read('medbox_tpl_v1'),
      dx: read('medbox_dxtpl_v1'),
      feed: read('medbox_feed_v1'),
      stars: read('medbox_quick_stars_1'),
      draft: read('medbox_write_draft_v1'),
      course: read('medbox_course_draft_v1'),
    });
  }
  async function restore(data) {
    if (!Writer.flush()) return;
    if (['G7','医疗百宝箱'].includes(data?.app) && G.valid(data.workspace)) {
      const d = data.workspace;
      if (
        (await U.confirm({
          title: '使用备份替换本地工作区？',
          text:
            '包含 ' +
            d.records.length +
            ' 份病例、' +
            d.notes.length +
            ' 份资料。原工作区将覆盖，建议先导出。',
          danger: true,
        })) &&
        save(d)
      ) {
        U.toast('工作区已还原');
        Router.refresh();
      }
      return;
    }
    const archive = Array.isArray(data) ? data : data?.archive;
    if (!Array.isArray(archive) && data?.app !== 'medbox-tpl') throw Error('不支持此备份格式');
    const templates = data.templates || (data.app === 'medbox-tpl' ? { custom: data.items } : {}),
      dx = data.dx || {};
    await Promise.all(['tpl', 'rx', 'sx', 'guides-index', 'drugs'].map((x) => Data.load(x)));
    const old = db(),
      next = JSON.parse(JSON.stringify(old));
    let added = 0,
      skipped = 0;
    for (const x of archive || []) {
      if (!x || !x.docs || typeof x.docs !== 'object') throw Error('旧病例缺少文书字段，未写入');
      if (next.records.some((r) => r.id && r.id === String(x.id))) {
        skipped++;
        continue;
      }
      const r = { uid: uid(), status: x.status === '已出院' ? '已出院' : '住院中', docs: {} };
      for (const k of Object.keys(Cases.attrs)) r[k] = String(x[k] ?? '');
      for (const [k, v] of Object.entries(x.docs))
        if (typeof v === 'string' && plain(v)) r.docs[k] = plain(v);
      next.records.push(r);
      added++;
    }
    for (const x of data.feed || []) {
      if (next.notes.some((n) => n.id === x.id)) {
        skipped++;
        continue;
      }
      const text = x.secs?.map((s) => [s.t, s.text].join('\n')).join('\n\n') || x.text;
      if (text) {
        next.notes.push({ id: x.id || uid(), name: x.name || '旧资料', text });
        added++;
      }
    }
    const put = (k, v) => {
      if (Object.hasOwn(next.tpl, k)) {
        skipped++;
        return;
      }
      if (Object.keys(v).length) {
        next.tpl[k] = v;
        added++;
      }
    };
    function convert(x) {
      const out = {};
      if (x.name) out.name = String(x.name);
      if (x.sections?.length) {
        out.sections = x.sections.map((s) => String(s.h || s));
        out.body = x.sections
          .map((s) => [s.h || s, s.req, s.ban, s.extraReq].filter(Boolean).join('：'))
          .join('\n\n');
      }
      if (x.sample) out.body = [out.body, x.sample].filter(Boolean).join('\n');
      return out;
    }
    for (const x of templates.custom || []) {
      if (!x?.name) {
        skipped++;
        continue;
      }
      put('legacy-' + (x.id || uid()), {
        dept: 'general',
        cat: x.cat || 'admission',
        custom: true,
        sections: ['正文'],
        body: '',
        off: !(templates.enabled?.[x.id] ?? x.enabled ?? true),
        ...convert(x),
      });
    }
    for (const t of Cases.list().filter((t) => !t.custom)) {
      const isDx = t.id.startsWith('dx:'),
        src = isDx ? dx : templates,
        k = isDx ? t.id.slice(3) : t.id,
        x = src.override?.[k],
        patch = {};
      if (src.enabled?.[k] != null) patch.off = !src.enabled[k];
      if (isDx && Array.isArray(x?.fields))
        patch.body = t.sections
          .map((h, i) => h + '：' + (x.fields[i] ?? Data.med().tpl.tplAll.x[k][i + 2]))
          .join('\n\n');
      if (!isDx && x) Object.assign(patch, convert(x));
      put(t.id, patch);
    }
    for (const x of data.stars || []) {
      const m = Data.med(),
        t = x.m,
        n = x.t;
      let k =
        t === 'dr' && m.drugs.some((v) => v.n === n)
          ? n
          : ['rx', 'sx'].includes(t)
            ? m[t].findIndex((v) => v.n === n)
            : t === 'gd'
              ? m.guides.find((v) => v.t === n)?.i
              : null;
      if (k == null || k === -1 || next.stars.some((y) => y.t === t && String(y.k) === String(k))) {
        skipped++;
        continue;
      }
      next.stars.push({ t, k: String(k), n });
      added++;
    }
    for (const k of ['draft', 'course']) {
      const x = data[k];
      if (!x) continue;
      const text = [
        ...Object.entries(x.fields || {})
          .filter(([, v]) => v)
          .map(([k, v]) => k + '：' + v),
        ...Object.entries(x.docs || {}).map(([k, v]) => k + '\n' + plain(v)),
      ].join('\n');
      if (text && !next.notes.some((n) => n.id === 'old-' + k)) {
        next.notes.push({ id: 'old-' + k, name: k === 'draft' ? '旧版病历草稿' : '旧版病程草稿', text });
        added++;
      }
    }
    if (!added) return U.toast('没有可新增数据，重复或不支持 ' + skipped + ' 项');
    if (
      (await U.confirm({
        title: '合并旧版资料？',
        text: '新增 ' + added + ' 项，跳过 ' + skipped + ' 项。旧草稿按本地资料保留，旧密钥不导入。',
      })) &&
      save(next)
    ) {
      Router.refresh();
      U.toast('已导入 ' + added + ' 项');
    }
  }
  function backup() {
    if (!Writer.flush()) return;
    G.download(
      new Blob([JSON.stringify({ app: '医疗百宝箱', version:'11.0', workspace: db(), at: Date.now() })], {
        type: 'application/json',
      }),
      '医疗百宝箱-V11.0-' + Date.now() + '.json',
    );
  }
  function csv() {
    const cols = ['住院号', '姓名', '性别', '年龄', '科室', '入院日期', '状态', '诊断', '文书数'];
    const field = (x) =>
      '"' +
      String(x ?? '')
        .replace(/^\s*[=+\-@]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const a = [
      cols,
      ...db().records.map((x) => [
        x.id,
        x.name,
        x.gender,
        x.age,
        x.dept,
        x.admitDate,
        x.status,
        x.diagnosis,
        Object.keys(x.docs).length,
      ]),
    ];
    G.download(
      new Blob(['\ufeff' + a.map((r) => r.map(field).join(',')).join('\r\n')], { type: 'text/csv' }),
      '病例清单.csv',
    );
  }
  return { backup, csv, local, restore };
})();
