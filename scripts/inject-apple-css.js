/*!
 * 在渲染完成的 HTML 中注入 Apple 版式增强层
 * 不改动 Firefly 主题源码，仅在 </head> 前插入一个 <link>
 */
hexo.extend.filter.register('after_render:html', function (str, data) {
  var name = (data && data.path) || '';
  if (!/\.html$/.test(name) && name !== 'index.html' && name !== '') {
    return str;
  }
  if (str.indexOf('/css/apple.css') !== -1) return str;
  if (str.indexOf('</head>') === -1) return str;

  var tag = '<link rel="stylesheet" href="/css/apple.css">\n';
  // 放在最后一个样式表之后，保证覆盖主题样式
  var idx = str.lastIndexOf('</head>');
  return str.slice(0, idx) + tag + str.slice(idx);
});
