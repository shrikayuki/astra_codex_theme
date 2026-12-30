//go:build !windows

package main

import "os"

// Exercise the same file operations in isolated development tests. Only the
// Windows frontend is packaged. There is no silent installation entry point.
func linked(info os.FileInfo) bool { return info.Mode()&os.ModeSymlink != 0 }
func main()                        { os.Exit(2) }
