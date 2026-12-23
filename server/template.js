import path from 'node:path';
import readFilesSync from '@cloudcmd/read-files-sync';

const __dirname = import.meta.dirname;
const templatePath = path.join(__dirname, '..', 'tmpl/fs');

export default readFilesSync(templatePath, 'utf8');
