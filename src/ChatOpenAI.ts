import OpenAI from "openai";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import 'dotenv/config'
import { logTitle } from "./utils";
import { describe } from "node:test";

export interface ToolCall {
    id: string;
    function: {
        name: string;
        arguments: string;
    };
}

export default class ChatOpenAI {

    private model: string;   // 使用的模型名称
    private llm: OpenAI;     // OpenAI 实例，llm通过model告知OpenAI要使用的模型
    private tools: Tool[];   // 工具数组
    private messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];   // 聊天消息列表  

    constructor(model: string, systemPrompt: string = '', tools: Tool[] = [], context: string = ''){
        this.llm = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
            baseURL: process.env.OPENAI_BASE_URL,
        });
        this.model = model;
        this.tools = tools;

        // console.log('读取到的 OPENAI_API_KEY:', process.env.OPENAI_API_KEY);
        // console.log('读取到的 OPENAI_BASE_URL:', process.env.OPENAI_BASE_URL);


        if(systemPrompt)
            this.messages.push({role: "system", content: systemPrompt});
        if(context)
            this.messages.push({role: "user", content: context});
    }


    // tool_calls转化流程 ： 
    // 自定义tools 
    // -> SDK（create方法的参数）
    // -> SDK返回的流式tool_calls 
    // -> 以字符串形式拼接到toolCalls 
    // -> 将toolCalls转化为SDK格式存到message中
    async chat(prompt?: string): Promise<{content: string, toolCalls: ToolCall[]}> {
        logTitle("CHAT");
        if(prompt)
            this.messages.push({role: "user", content: prompt})

        const stream = await this.llm.chat.completions.create({
            model: this.model,
            messages: this.messages,
            stream: true,
            tools: this.getToolsDefinition(),
        });

        let content = '';
        let toolCalls : ToolCall[] = [];
        logTitle("RESPONSE");
        for await (const chunk of stream){
                const delta = chunk.choices[0].delta;
                // 处理Content
                if(delta.content){
                    const contentChunk = chunk.choices[0].delta.content || "";
                    content += contentChunk;
                    process.stdout.write(contentChunk);
                }
                // 处理ToolCall，将SDK返回的tool_calls累加到toolCalls
                if(delta.tool_calls){
                    for(const toolCallChunk of delta.tool_calls){
                        // 如果当前toolCall是第一次传输过来，就创建
                        if(toolCalls.length <= toolCallChunk.index){
                            toolCalls.push({id: '', function: {name: '', arguments: ''}});
                        }   
                        // toolCall数据拼接
                        let currentCall = toolCalls[toolCallChunk.index]
                        if(toolCallChunk.id)    currentCall.id += toolCallChunk.id;
                        if(toolCallChunk.function?.name)    currentCall.function.name += toolCallChunk.function.name;
                        if(toolCallChunk.function?.arguments)   currentCall.function.arguments += toolCallChunk.function.arguments;
                    }
                }
            
        }

        this.messages.push({
            role: "assistant", 
            content: content, 
            tool_calls: toolCalls.map(call => ({
                            id: call.id,
                            type: "function",
                            function: call.function
                        }))
            });
        
        return {
            content: content,
            toolCalls: toolCalls,
        };
    }

    // 将工具的返回结果追加到消息数组
    public appendToolResult(toolCallId: string, toolOutput: string) {
        this.messages.push({
            role: "tool",
            content: toolOutput,
            tool_call_id: toolCallId
        });
    }

    // 将输入的工具数组，转化为SDK格式
    private getToolsDefinition(): OpenAI.Chat.Completions.ChatCompletionTool[]{
        return this.tools.map( (tool) => ({
            type: "function",
            function: {
                name: tool.name,
                description: tool.description,
                parameters: tool.inputSchema,
            },
        }));
    }

}