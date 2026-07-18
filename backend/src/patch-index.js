const fs = require('fs');
let code = fs.readFileSync('index.ts', 'utf8');

// 1. Add imports
const imports = `import jwt from 'jsonwebtoken';
import { User } from './models/User';
import { authenticateToken, AuthRequest } from './middleware/auth';\n`;
code = code.replace("import { ProjectModel } from './models/Project';", imports + "import { ProjectModel } from './models/Project';");

// 2. Add auth endpoints before /projects
const authEndpoints = `
app.post('/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email in use' });
    const user = new User({ email, password });
    await user.save();
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'supersecret');
    res.json({ token, user: { email: user.email, maxSpendLimit: user.maxSpendLimit } });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user: any = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'supersecret');
    res.json({ token, user: { email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend } });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

app.get('/user/settings', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

app.patch('/user/settings', authenticateToken, async (req: AuthRequest, res: express.Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (req.body.openaiKey !== undefined) user.openaiKey = req.body.openaiKey;
    if (req.body.maxSpendLimit !== undefined) user.maxSpendLimit = req.body.maxSpendLimit;
    await user.save();
    res.json({ success: true, user: { email: user.email, openaiKey: user.openaiKey, maxSpendLimit: user.maxSpendLimit, currentSpend: user.currentSpend } });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});
`;
code = code.replace("// Projects API Endpoint - List projects", authEndpoints + "\n// Projects API Endpoint - List projects");

// 3. Add authenticateToken and fix req typing for /projects endpoints
code = code.replace(/app\.get\('\/projects', async \(req, res\) =>/g, "app.get('/projects', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/ProjectModel\.find\(\)/g, "ProjectModel.find({ userId: req.userId })");

code = code.replace(/app\.post\('\/projects', async \(req, res\) =>/g, "app.post('/projects', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
// inside POST /projects, add userId to projectData
code = code.replace(/id: projectId,/g, "id: projectId,\n      userId: req.userId,");

code = code.replace(/app\.post\('\/projects\/:id\/plot', async \(req, res\) =>/g, "app.post('/projects/:id/plot', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/app\.patch\('\/projects\/:id\/bible', async \(req, res\) =>/g, "app.patch('/projects/:id/bible', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/app\.post\('\/projects\/:id\/generate-novel', async \(req, res\) =>/g, "app.post('/projects/:id/generate-novel', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/app\.patch\('\/projects\/:id\/chapters\/:chapterId', async \(req, res\) =>/g, "app.patch('/projects/:id/chapters/:chapterId', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/app\.post\('\/projects\/:id\/chapters\/:chapterId\/regenerate', async \(req, res\) =>/g, "app.post('/projects/:id/chapters/:chapterId/regenerate', authenticateToken, async (req: AuthRequest, res: express.Response) =>");
code = code.replace(/app\.get\('\/projects\/:id\/export', async \(req, res\) =>/g, "app.get('/projects/:id/export', authenticateToken, async (req: AuthRequest, res: express.Response) =>");

// Update all ProjectModel.findOne({ id: req.params.id }) to also verify userId
code = code.replace(/ProjectModel\.findOne\(\{ id: req\.params\.id \}\)/g, "ProjectModel.findOne({ id: req.params.id, userId: req.userId })");

fs.writeFileSync('index.ts', code);
console.log('Modified index.ts');
