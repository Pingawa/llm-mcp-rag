import MCPClient from "./MCPClient";
import Agent from "./Agent";
import path from "path";
// import EmbeddingRetriever from "./EmbeddingRetriever";
import fs from "fs";
import { logTitle } from "./utils";

const URL = 'https://news.ycombinator.com/'
const outPath = path.join(process.cwd(), 'output');
const TASK = `
告诉我Antonette的信息,先从我给你的context中找到相关信息,总结后创作一个关于她的故事
把故事和她的基本信息保存到${outPath}/antonette.md,输出一个漂亮md文件
`

const fetchMCP = new MCPClient("mcp-server-fetch", "uvx", ['mcp-server-fetch']);
const fileMCP = new MCPClient("mcp-server-file", "npx", ['-y', '@modelcontextprotocol/server-filesystem', outPath]);

// async function main() {
//     const llm = new ChatOpenAI('gpt-3.5-turbo');
//     const {content, toolCalls} = await llm.chat('你好');
//     console.log(content);
//     console.log(toolCalls)
// }

// async function main() {
//     const fetchMcp = new MCPClient('fetch', 'uvx', ['mcp-server-fetch'])
//     await fetchMcp.init()
//     const tools = fetchMcp.getTools()
//     console.log(tools)
//     await fetchMcp.close()
// }

async function main() {
    const agent = new Agent('gpt-3.5-turbo', [fetchMCP, fileMCP]);
    await agent.init();
    const response = await agent.invoke('爬取https://news.ycombinator.com/的内容，并且总结后输出到${currentDirs}的news.md文件中')
    console.log(response)
}

main()

