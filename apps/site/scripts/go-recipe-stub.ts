// Minimal Go SDK surface used by the recipe. Invoke the registered handler as a host would.
export const GO_MCP_STUB = `package mcp

import (
    "context"
    "encoding/json"
    "fmt"
)

type Implementation struct { Name, Version string }
type Tool struct { Name, Description string }
type CallToolRequest struct{}
type Content interface{}
type TextContent struct { Text string }
type CallToolResult struct { Content []Content }
type StdioTransport struct{}
type Server struct { run func(context.Context) error }

func NewServer(impl *Implementation, options any) *Server {
    if impl.Name != "stock" { panic("wrong server") }
    return &Server{}
}

func AddTool[In, Out any](s *Server, tool *Tool, handler func(context.Context, *CallToolRequest, In) (*CallToolResult, Out, error)) {
    if tool.Name != "inventory" || tool.Description == "" { panic("wrong tool") }
    s.run = func(ctx context.Context) error {
        for _, warehouse := range []string{"east", "west", "unknown"} {
            var in In
            if err := json.Unmarshal([]byte(fmt.Sprintf("{\\"warehouse\\":%q}", warehouse)), &in); err != nil { return err }
            result, output, err := handler(ctx, &CallToolRequest{}, in)
            if err != nil { return err }
            if any(output) != nil || len(result.Content) != 1 { panic("expected one text result only") }
            fmt.Printf("%q\\n", result.Content[0].(*TextContent).Text)
        }
        return nil
    }
}

func (s *Server) Run(ctx context.Context, transport *StdioTransport) error { return s.run(ctx) }
`;
