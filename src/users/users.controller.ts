import { Controller, Get } from "@nestjs/common"
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger"
import { EmptyUsersResponse } from "../common/swagger/api.models"

@Controller("users")
@ApiTags("Users")
export class UsersController {
  @Get()
  @ApiOperation({ summary: "Get the legacy empty users list" })
  @ApiOkResponse({ type: EmptyUsersResponse })
  list() {
    return { users: [] }
  }
}
