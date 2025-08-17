import { Client } from "@modelcontextprotocol/sdk/client/index.js"; 
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"; 
import { Tool } from "@modelcontextprotocol/sdk/types.js"; 
import { AnyARecord } from "dns";

export default class MCPClient {
    private mcp: Client;    // MCP 客户端实例，用来封装客户端
    private command: string;    // 要执行的外部命令（比如 python、可执行文件路径）
    private args: string[]  // 外部命令的参数数组
    private transport: StdioClientTransport | null = null;   // 传输层对象，连接后才会有值
    private tools: Tool[] = [];  

    constructor(name: string, command: string, args: string[], version?: string) { 
        // 初始化 MCP 客户端，设置 name 和 version（默认 0.0.1）
        this.mcp = new Client({ name, version: version || "0.0.1" }); 
        this.command = command; 
        this.args = args; 
    }

    // 连接 MCP 服务器
    private async connectToServer() { 
        try {
            // 创建传输层对象
            this.transport = new StdioClientTransport({ 
                command: this.command,
                args: this.args,
            });

            // 将 MCP Client 与 transport 绑定，
            // transport 通过子进程的 stdin/stdout 与外部 MCP 服务器通信
            await this.mcp.connect(this.transport); 

            // 获取服务员器提供的工具列表
            const toolsResult = await this.mcp.listTools(); 
            // 保留工具的 name/description/inputSchema
            this.tools = toolsResult.tools.map((tool) => { 
                return {
                    name: tool.name,
                    description: tool.description,
                    inputSchema: tool.inputSchema,
                };
            });
            console.log( 
                "Connected to server with tools:",
                this.tools.map(({ name }) => name)
            );
        } catch (e) { 
            console.log("Failed to connect to MCP server: ", e); 
            throw e; 
        }
    }

    public async callTool(name: string, params: Record<string, any>){
        return await this.mcp.callTool({name, arguments: params})
    }

    public async close(){
        await this.mcp.close();
    }

    public async init(){
        await this.connectToServer();
    }

    public getTools(){
        return this.tools;
    }

}
