import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CompressTool } from '@/components/tools/CompressTool';
import { ConvertTool } from '@/components/tools/ConvertTool';
import { ResizeTool } from '@/components/tools/ResizeTool';

const tool = location.pathname.split('/')[2];
const container = document.getElementById('root');
if (!container) throw new Error('Batch fixture root is missing.');
const root = createRoot(container);
root.render(
  <StrictMode>
    {tool === 'convert' ? <ConvertTool /> : tool === 'resize' ? <ResizeTool /> : <CompressTool />}
  </StrictMode>,
);
document.addEventListener('unmount-batch-fixture', () => root.unmount(), { once: true });
