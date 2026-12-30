'use strict';
// Optional, explicit user command. Nothing here runs when the pet starts.
// All handler commands are absolute. No prompt text enters a command line.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual: same } = require('node:util');
const { location } = require('./pulse.cjs');
const events = Object.freeze({
  SessionStart:'idle', UserPromptSubmit:'thinking', PreToolUse:'tool',
  PermissionRequest:'waiting', PostToolUse:'thinking', Stop:'done',
  Interrupt:'interrupt', SessionEnd:'rest'
});
const names = Object.keys(events);
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const json = value => JSON.stringify(value, null, 2) + '\n';
const isFile = file => fs.lstatSync(file, {throwIfNoEntry:false});
const message = '群星配置与当前文件不一致。已停止操作，请保留备份并检查 hooks.json。';
function text(file) {
  const stat = isFile(file);
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 8 * 1024 * 1024)
    throw Error('只支持小于 8 MB 的普通文件，已跳过链接或异常文件。');
  const bytes = fs.readFileSync(file);
  const content = bytes.toString('utf8');
  if (!Buffer.from(content).equals(bytes)) throw Error('原文件不是有效 UTF-8，已停止操作。');
  return content;
}
function parse(data) {
  try {
    const result = JSON.parse(data.replace(/^\ufeff/, ''));
    if (!record(result)) throw Error();
    return result;
  } catch { throw Error('无法读取原有 JSON。请修复格式后重试，原文件未被改写。'); }
}
function folder(name) {
  if (!isFile(name)) fs.mkdirSync(name, {mode:0o700, recursive:true});
  if (!isFile(name).isDirectory()) throw Error('目录指向链接或不是普通目录，操作已停止。');
}
function literal(value, shell) {
  if (/[\r\n\0]/.test(value)) throw Error('路径中不能有换行或空字符。');
  if (shell === 'ps') return "'" + value.replaceAll("'", "''") + "'";
  if (shell === 'cmd') {
    if (/[%"!]/.test(value)) throw Error('该路径含有 cmd 特殊字符，请选择普通目录。');
    return '"' + value + '"';
  }
  return "'" + value.replaceAll("'", "'\\''") + "'";
}
function makeHandlers(exe, script, shell) {
  const call = (shell === 'ps' ? '& ' : '') + literal(exe, shell) + ' ' + literal(script, shell);
  return Object.fromEntries(names.map(key => [key, {
    type:'command', command:call + ' ' + events[key],
    ...(key === 'SessionEnd' ? {} : {async:true}), timeout:3
  }]));
}
function modify(raw, handlers, add, original) {
  const obj = raw === null ? {} : parse(raw);
  if (add && !Object.hasOwn(obj,'hooks')) obj.hooks = {};
  if (!record(obj.hooks)) throw Error(message);
  for (const key of names) {
    const list = obj.hooks[key];
    if (Object.hasOwn(obj.hooks, key) && (!Array.isArray(list) ||
        list.some(g => !record(g) || !Array.isArray(g.hooks)))) throw Error(message);
    if (add) {
      if (list?.some(g => g.hooks.some(h => same(h,handlers[key])))) throw Error(message);
      (obj.hooks[key] ??= []).push({hooks:[handlers[key]]});
      continue;
    }
    if (!list) throw Error(message);
    const matching = list.filter(group => group.hooks.some(h => same(h, handlers[key])));
    if (matching.length !== 1) throw Error(message);
    const group = matching[0];
    if (group.hooks.filter(h => same(h, handlers[key])).length !== 1) throw Error(message);
    group.hooks = group.hooks.filter(h => !same(h, handlers[key]));
    if (!group.hooks.length) {
      if (Object.keys(group).length !== 1) throw Error(message);
      list.splice(list.indexOf(group), 1);
    }
    if (list.length === 0 && !original?.hooks?.[key]) delete obj.hooks[key];
  }
  if (!add && !Object.keys(obj.hooks).length && !original?.hooks) delete obj.hooks;
  return obj;
}
function fresh(file, data) {
  fs.writeFileSync(file, data, {mode:0o600, flag:'wx'});
}
function publish(target, prev, next) {
  const temp = target + '.qunxing-' + randomUUID() + '.tmp';
  if (next !== null) fresh(temp, next);
  try {
    if (text(target) !== prev) throw Error('检测到并发修改，已停止操作。');
    if (next === null) fs.unlinkSync(target);
    else fs.renameSync(temp, target);
  } finally {
    if (next !== null && isFile(temp)) fs.unlinkSync(temp);
  }
}
function manage(action, shell = process.platform === 'win32' ? 'cmd' : 'sh') {
  const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  if (!path.isAbsolute(home)) throw Error('请使用绝对路径设置 CODEX_HOME。');
  const directory = isFile(home);
  if (directory && !directory.isDirectory()) throw Error('CODEX_HOME 指向链接或不是普通目录，操作已停止。');
  const config = path.join(home, 'hooks.json');
  const folderPath = path.join(home, 'qunxing-v3');
  const helper = path.join(folderPath, 'pulse.cjs');
  const receipt = path.join(folderPath, 'installed.json');
  const code = fs.readFileSync(path.join(__dirname, 'pulse.cjs'), 'utf8');
  const raw = text(config);
  if (isFile(folderPath) && !isFile(folderPath).isDirectory()) throw Error(message);
  const meta = text(receipt);
  const registered = meta === null ? null : parse(meta);
  if (action === 'status') {
    if (!registered) return '尚未安装群星事件联动。';
    if (!record(registered.handlers) || text(helper) !== code) throw Error(message);
    modify(raw, registered.handlers, false);
    return '已安装群星事件联动。请在本地 Codex 使用 /hooks 核对信任状态。';
  }
  if (action === 'preview') return json(makeHandlers(process.execPath, helper, shell));
  if (action === 'install') {
    if (registered) return manage('status', shell);
    if (isFile(helper) || raw?.includes('qunxing-v3')) throw Error(message);
    const handlers = makeHandlers(process.execPath, helper, shell);
    const next = json(modify(raw, handlers, true));
    folder(home); folder(folderPath); folder(path.dirname(location()));
    const backup = raw === null ? null : 'hooks-' + randomUUID() + '.bak';
    if (backup) fresh(path.join(folderPath, backup), raw);
    fresh(helper, code);
    try {
      fresh(receipt, json({handlers, backup}));
      try { publish(config, raw, next); }
      catch (error) { fs.unlinkSync(receipt); throw error; }
    } catch (error) {
      fs.unlinkSync(helper); throw error;
    }
    return '已添加 8 种本地事件。' + (backup ? '\n原文件备份在 ' + path.join(folderPath, backup) : '') +
      '\n重启本地 Codex 后用 /hooks 审阅并信任这些处理程序。';
  }
  if (action !== 'remove') throw Error('可用命令为 preview、status、install 或 remove。');
  if (!registered) return '群星事件联动没有安装记录，未修改配置。';
  if (!record(registered.handlers) || text(helper) !== code) throw Error(message);
  const {backup, handlers} = registered;
  if (backup !== null && !/^hooks-[0-9a-f-]{36}\.bak$/.test(backup)) throw Error(message);
  const initial = backup === null ? null : text(path.join(folderPath, backup));
  if (backup && initial === null) throw Error('原始备份缺失，已保留现有配置。');
  const original = initial === null ? {} : parse(initial);
  const clean = modify(raw, handlers, false, original);
  const unmodified = same(clean,original);
  if (json(clean).includes('qunxing-v3')) throw Error(message);
  if (!unmodified) fresh(path.join(folderPath, 'before-remove-' + randomUUID() + '.bak'), raw);
  publish(config, raw, unmodified ? initial : json(clean));
  fs.unlinkSync(helper);
  fs.unlinkSync(receipt);
  return unmodified ? '已移除群星事件联动，原始配置已恢复。' : '已移除群星事件联动，保留其他配置及其备份。';
}
if (require.main === module) {
  try {
    const alt = process.platform === 'win32' && process.argv[3] === '--powershell';
    console.log(manage(process.argv[2] || 'status', alt ? 'ps' : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = {manage, makeHandlers, events};
