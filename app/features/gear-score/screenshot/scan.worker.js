import { scan } from './reader.js'

self.onmessage = ({ data }) => self.postMessage(scan(data))
