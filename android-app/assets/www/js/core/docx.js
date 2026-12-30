/* 最小 OOXML 包：无宏、无外链，不用 HTML 冒充 .doc。 */
window.Documents = (() => {
  const enc = new TextEncoder(),
    bytes = (s) => enc.encode(s),
    xml = (s) => U.esc(s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''));
  function zip(files) {
    const blocks = [],
      dir = [];
    let offset = 0,
      length = 0;
    function u(n, k = 4) {
      return Array.from({ length: k }, (_, i) => (n >>> (8 * i)) & 255);
    }
    for (const [name, s] of Object.entries(files)) {
      const n = bytes(name),
        d = bytes(s);
      let crc = -1;
      for (const b of d) {
        crc ^= b;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      const meta = [
        20,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        33,
        0,
        ...u(~crc),
        ...u(d.length),
        ...u(d.length),
        ...u(n.length, 2),
        0,
        0,
      ];
      const local = new Uint8Array([80, 75, 3, 4, ...meta, ...n]);
      const entry = new Uint8Array([80, 75, 1, 2, 20, 0, ...meta, ...Array(10).fill(0), ...u(offset), ...n]);
      dir.push(entry);
      blocks.push(local, d);
      length += entry.length;
      offset += local.length + d.length;
    }
    return new Blob(
      [
        ...blocks,
        ...dir,
        new Uint8Array([
          80,
          75,
          5,
          6,
          0,
          0,
          0,
          0,
          ...u(dir.length, 2),
          ...u(dir.length, 2),
          ...u(length),
          ...u(offset),
          0,
          0,
        ]),
      ],
      { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    );
  }
  function word(parts) {
    const body = parts
      .map(([title, text], i) =>
        [title, ...text.split(/\r?\n/)]
          .map(
            (v, j) =>
              `<w:p>${!j && i ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}<w:r><w:rPr>${!j ? '<w:b/><w:sz w:val="32"/>' : '<w:sz w:val="23"/>'}</w:rPr><w:t xml:space="preserve">${xml(v)}</w:t></w:r></w:p>`,
          )
          .join(''),
      )
      .join('');
    return zip({
      '[Content_Types].xml':
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      '_rels/.rels':
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/document.xml':
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        body +
        '</w:body></w:document>',
    });
  }
  function name(k) {
    return (
      {
        daily: '日常病程 · 第 2 日',
        daily3: '日常病程 · 第 3 日',
        daily4: '日常病程 · 第 4 日',
        plan: '诊疗方案',
      }[k] ||
      WritingData.spec[k]?.name ||
      WritingData.course[k]?.name ||
      k
    );
  }
  const parts = (d) =>
    Object.entries(d)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => [name(k), v]);
  function choose(d, k) {
    const a = parts(d);
    if (!a.length) return U.toast('没有可导出的正文');
    G.sheet(
      '导出文书',
      `<label class="choice"><input type="radio" name="range" checked>全部文书（${a.length} 份）</label><label class="choice"><input type="radio" name="range" id="single">当前文书</label><select id="which">${a.map(([n], i) => G.opt(i, n, n === name(k) ? i : -1)).join('')}</select><p>Word · 仅保存到本机，请先核对内容。文件未加密。</p>${G.bt('save', '保存到本机', 'primary full')}`,
      (p, close) => {
        G.$('which').onchange = () => (G.$('single').checked = true);
        G.bind(p, (act) => {
          if (act === 'save') {
            G.download(
              word(G.$('single').checked ? [a[+G.$('which').value]] : a),
              '文书-' + Date.now() + '.docx',
            );
            close();
          }
        });
      },
    );
  }
  return {
    choose,
    name,
    copyAll: (d) =>
      U.copy(
        parts(d)
          .map((a) => a.join('\n'))
          .join('\n\n'),
      ),
  };
})();
